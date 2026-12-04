// Access360 backend — Express + SQLite (node:sqlite). Auto-configures .env,
// database, tables and (outside production) demo accounts on first start.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// --- Auto-generate .env with a JWT secret if missing ---
// On Vercel the project folder is read-only, so file writes are skipped there
// and a per-instance secret is kept in /tmp instead (see below).
const ENV_PATH = path.join(__dirname, '.env');
const ON_VERCEL = !!process.env.VERCEL;
if (!ON_VERCEL && !fs.existsSync(ENV_PATH)) {
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(ENV_PATH, `PORT=5000\nJWT_SECRET=${secret}\nJWT_EXPIRES_IN=8h\nNODE_ENV=development\nSEED_DEMO=true\n`);
  console.log('[Access360] Generated server/.env with a new JWT secret.');
}
require('dotenv').config({ path: ENV_PATH });
if (!process.env.JWT_SECRET) {
  try {
    const f = path.join('/tmp', 'access360-jwt-secret');
    if (fs.existsSync(f)) process.env.JWT_SECRET = fs.readFileSync(f, 'utf8').trim();
    else { const s = crypto.randomBytes(48).toString('hex'); fs.writeFileSync(f, s); process.env.JWT_SECRET = s; }
  } catch { process.env['JWT_SECRET'] = crypto.randomBytes(48).toString('hex'); }
}

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const QRCode = require('qrcode');
const { db, audit } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json({ limit: '1mb' }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please try again later.' } });

// ---------- helpers ----------
const nowISO = () => new Date().toISOString();
const newToken = () => 'A360-' + crypto.randomBytes(24).toString('hex').toUpperCase();
const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, department: u.department, role: u.role, status: u.status, created_at: u.created_at });
const getUser = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = getUser(payload.id);
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    if (user.status !== 'active') return res.status(403).json({ error: 'Account is deactivated.' });
    req.user = user;
    next();
  } catch (_) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
}
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have permission to perform this action.' });

function createAlert(type, severity, message, userId = null) {
  try {
    db.prepare('INSERT INTO alerts (type, severity, message, user_id) VALUES (?,?,?,?)').run(type, severity, message, userId);
  } catch (_) { /* alerts must never break the request */ }
}

function ensurePermission(userId) {
  db.prepare('INSERT OR IGNORE INTO access_permissions (user_id) VALUES (?)').run(userId);
  return db.prepare('SELECT * FROM access_permissions WHERE user_id = ?').get(userId);
}
function createPass({ userId = null, visitorRequestId = null, type, expiresAt = null }) {
  const token = newToken();
  const info = db.prepare('INSERT INTO qr_passes (user_id, visitor_request_id, token, type, expires_at) VALUES (?,?,?,?,?)')
    .run(userId, visitorRequestId, token, type, expiresAt);
  return db.prepare('SELECT * FROM qr_passes WHERE id = ?').get(info.lastInsertRowid);
}
async function passWithQr(pass) {
  const qr = await QRCode.toDataURL(pass.token, { margin: 1, width: 260 });
  return { ...pass, qr };
}
function occupancy() {
  const row = db.prepare(`
    SELECT COUNT(*) AS c FROM access_logs
    WHERE result='success' AND pass_id IS NOT NULL AND event='entry'
      AND id IN (SELECT MAX(id) FROM access_logs WHERE result='success' AND pass_id IS NOT NULL GROUP BY pass_id)`).get();
  return row.c;
}

// ---------- seed demo accounts (non-production only) ----------
function seedDemo() {
  const enabled = process.env.NODE_ENV !== 'production' && String(process.env.SEED_DEMO || 'true') !== 'false';
  if (!enabled) return;
  const existing = db.prepare('SELECT COUNT(*) AS c FROM users WHERE is_demo = 1').get().c;
  if (existing > 0) return;
  const demos = [
    ['Demo Administrator', 'admin@svce.demo', 'Administration', 'Administrator'],
    ['Demo Security Officer', 'security@svce.demo', 'Security Office', 'Security Officer'],
    ['Demo Student', 'student@svce.demo', 'Computer Science and Engineering', 'Student'],
    ['Demo Employee', 'employee@svce.demo', 'Computer Science and Engineering', 'Employee'],
    ['Demo Visitor', 'visitor@svce.demo', 'Guest', 'Visitor'],
  ];
  const lines = ['Access360 demo accounts (local only — do not share/commit this file)', `Generated: ${nowISO()}`, ''];
  const ins = db.prepare('INSERT INTO users (name, email, phone, department, role, password_hash, is_demo) VALUES (?,?,?,?,?,?,1)');
  for (const [name, email, dept, role] of demos) {
    const password = crypto.randomBytes(9).toString('base64').replace(/[^a-zA-Z0-9]/g, '') + '@1';
    ins.run(name, email, '9876543210', dept, role, bcrypt.hashSync(password, 10));
    const u = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    ensurePermission(u.id);
    if (role === 'Student' || role === 'Employee') createPass({ userId: u.id, type: 'personal' });
    lines.push(`${role}: ${email} / ${password}`);
  }
  const credPath = path.join(__dirname, '.demo-credentials.txt');
  try { fs.writeFileSync(credPath, lines.join('\n') + '\n'); } catch { /* read-only filesystem (serverless) */ }
  console.log('\n================ Access360 DEMO ACCOUNTS (shown once) ================');
  console.log(lines.join('\n'));
  console.log(`Also saved locally to server/.demo-credentials.txt (gitignored).`);
  console.log('========================================================================\n');
  audit(null, 'DEMO_SEED', 'Demo accounts created');
}

// ---------- auth routes ----------
const PUBLIC_ROLES = ['Student', 'Employee', 'Visitor'];

app.post('/api/auth/register', authLimiter, (req, res) => {
  const { name, email, phone = '', department = '', role, password, confirmPassword } = req.body || {};
  if (!name || !email || !role || !password) return res.status(400).json({ error: 'Name, email, role and password are required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (!PUBLIC_ROLES.includes(role)) return res.status(403).json({ error: 'Security Officer and Administrator accounts can only be created by an administrator.' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase())) return res.status(409).json({ error: 'An account with this email already exists.' });
  const info = db.prepare('INSERT INTO users (name, email, phone, department, role, password_hash) VALUES (?,?,?,?,?,?)')
    .run(name.trim(), email.toLowerCase(), phone, department, role, bcrypt.hashSync(password, 10));
  const user = getUser(info.lastInsertRowid);
  ensurePermission(user.id);
  if (role === 'Student' || role === 'Employee') createPass({ userId: user.id, type: 'personal' });
  audit(user.id, 'REGISTER', `${role} account registered`);
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
  res.status(201).json({ token, user: publicUser(user), message: 'Registration successful.' });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    audit(user ? user.id : null, 'LOGIN_FAILED', `Failed login for ${email}`);
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.status !== 'active') return res.status(403).json({ error: 'This account has been deactivated. Contact the administrator.' });
  audit(user.id, 'LOGIN', `${user.role} logged in`);
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
  res.json({ token, user: publicUser(user), message: 'Login successful.' });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

app.put('/api/profile', auth, (req, res) => {
  const { name, phone, department } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Name is required.' });
  db.prepare('UPDATE users SET name = ?, phone = ?, department = ? WHERE id = ?').run(name.trim(), phone || '', department || '', req.user.id);
  audit(req.user.id, 'PROFILE_UPDATE', 'Profile updated');
  res.json({ user: publicUser(getUser(req.user.id)), message: 'Profile updated.' });
});

// ---------- personal pass / history ----------
app.get('/api/my/pass', auth, async (req, res) => {
  if (!['Student', 'Employee'].includes(req.user.role)) return res.status(400).json({ error: 'Personal QR passes are issued to students and employees.' });
  let pass = db.prepare("SELECT * FROM qr_passes WHERE user_id = ? AND type='personal' AND status='active' ORDER BY id DESC").get(req.user.id);
  if (!pass) pass = createPass({ userId: req.user.id, type: 'personal' });
  res.json({ pass: await passWithQr(pass), permission: ensurePermission(req.user.id) });
});

app.get('/api/my/history', auth, (req, res) => {
  const rows = db.prepare('SELECT * FROM access_logs WHERE user_id = ? OR visitor_request_id IN (SELECT id FROM visitor_requests WHERE applicant_user_id = ?) ORDER BY id DESC LIMIT 100').all(req.user.id, req.user.id);
  res.json({ history: rows });
});

app.get('/api/my/permission', auth, (req, res) => res.json({ permission: ensurePermission(req.user.id) }));

// ---------- announcements / locations ----------
app.get('/api/announcements', auth, (req, res) => {
  res.json({ announcements: db.prepare('SELECT * FROM announcements ORDER BY id DESC LIMIT 20').all() });
});
app.get('/api/locations', (req, res) => {
  res.json({ locations: db.prepare('SELECT * FROM campus_locations ORDER BY id').all() });
});

// ---------- emergency reports ----------
const CATEGORIES = ['Security Incident', 'Medical Emergency', 'Suspicious Activity', 'Lost Belongings', 'Other'];
app.post('/api/emergency', auth, (req, res) => {
  const { category, description, location = '', priority = 'medium' } = req.body || {};
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Please choose a valid incident category.' });
  if (!description || String(description).trim().length < 5) return res.status(400).json({ error: 'Please describe the incident (at least 5 characters).' });
  if (!['low', 'medium', 'high', 'critical'].includes(priority)) return res.status(400).json({ error: 'Invalid priority.' });
  const info = db.prepare('INSERT INTO emergency_reports (user_id, reporter_name, category, description, location, priority) VALUES (?,?,?,?,?,?)')
    .run(req.user.id, req.user.name, category, description.trim(), location, priority);
  audit(req.user.id, 'EMERGENCY_REPORT', `${category} reported`);
  createAlert('emergency', 'high', `Emergency reported: ${category} — ${description.trim()}${location ? ` at ${location}` : ''} (Priority: ${priority})`, req.user.id);
  res.status(201).json({ report: db.prepare('SELECT * FROM emergency_reports WHERE id = ?').get(info.lastInsertRowid), message: 'Emergency report submitted. For immediate danger, call campus security / emergency services directly.' });
});
app.get('/api/my/emergencies', auth, (req, res) => {
  res.json({ reports: db.prepare('SELECT * FROM emergency_reports WHERE user_id = ? ORDER BY id DESC').all(req.user.id) });
});

// ---------- visitor requests ----------
app.post('/api/visitor/apply', auth, requireRole('Visitor', 'Employee'), (req, res) => {
  const { visitorName, visitorEmail = '', visitorPhone = '', purpose, host, arrival } = req.body || {};
  const isInvitation = req.user.role === 'Employee';
  const name = isInvitation ? visitorName : req.user.name;
  const email = isInvitation ? visitorEmail : req.user.email;
  if (!name || !purpose || !host || !arrival) return res.status(400).json({ error: 'Visitor name, purpose, person/department to visit and expected arrival are required.' });
  if (isNaN(Date.parse(arrival))) return res.status(400).json({ error: 'Invalid arrival date/time.' });
  const info = db.prepare(`INSERT INTO visitor_requests (applicant_user_id, source, visitor_name, visitor_email, visitor_phone, purpose, host, arrival)
    VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, isInvitation ? 'invitation' : 'application', name, email, isInvitation ? visitorPhone : req.user.phone, purpose, host, arrival);
  audit(req.user.id, isInvitation ? 'VISITOR_INVITATION' : 'VISITOR_APPLICATION', `Visitor request #${info.lastInsertRowid}`);
  res.status(201).json({ request: db.prepare('SELECT * FROM visitor_requests WHERE id = ?').get(info.lastInsertRowid), message: isInvitation ? 'Visitor invitation submitted for approval.' : 'Visitor pass application submitted.' });
});
app.get('/api/visitor/my', auth, (req, res) => {
  res.json({ requests: db.prepare('SELECT * FROM visitor_requests WHERE applicant_user_id = ? ORDER BY id DESC').all(req.user.id) });
});
app.get('/api/visitor/my/pass', auth, async (req, res) => {
  const pass = db.prepare(`SELECT p.* FROM qr_passes p JOIN visitor_requests v ON v.id = p.visitor_request_id
    WHERE v.applicant_user_id = ? AND p.type='visitor' ORDER BY p.id DESC`).get(req.user.id);
  if (!pass) return res.status(404).json({ error: 'No visitor pass yet. Your pass appears here after approval.' });
  const effective = { ...pass };
  if (pass.status === 'active' && pass.expires_at && new Date(pass.expires_at) < new Date()) effective.status = 'expired';
  res.json({ pass: await passWithQr(effective) });
});

// ---------- security ----------
app.post('/api/security/verify', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  const { token, gate = 'Main Gate' } = req.body || {};
  if (!token) return res.status(400).json({ error: 'QR token is required.' });
  const deny = (verdict, color, reason, holder = '', pass = null, extra = {}) => {
    db.prepare('INSERT INTO access_logs (pass_id, user_id, visitor_request_id, holder_name, event, result, reason, gate, verified_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(pass ? pass.id : null, pass ? pass.user_id : null, pass ? pass.visitor_request_id : null, holder, extra.event || 'entry', 'denied', reason, gate, req.user.id);
    audit(req.user.id, 'ACCESS_DENIED', `${reason} at ${gate}`);
    const ALERT_FOR = {
      unauthorized: ['unauthorized_attempt', 'high'],
      expired: ['expired_pass', 'medium'],
      duplicate: ['duplicate_scan', 'low'],
    };
    const a = ALERT_FOR[verdict];
    if (a) createAlert(a[0], a[1], `${reason} Holder: ${holder || 'Unknown'} · Gate: ${gate}`, pass ? pass.user_id : null);
    return res.json({ ok: false, verdict, color, message: reason, holder, ...extra });
  };
  const pass = db.prepare('SELECT * FROM qr_passes WHERE token = ?').get(String(token).trim());
  if (!pass) return deny('unauthorized', 'red', 'Unauthorized pass — token not recognized.');
  let holder = '';
  let visitorReq = null;
  if (pass.user_id) { const u = getUser(pass.user_id); holder = u ? `${u.name} (${u.role})` : 'Unknown user'; }
  if (pass.visitor_request_id) { visitorReq = db.prepare('SELECT * FROM visitor_requests WHERE id = ?').get(pass.visitor_request_id); holder = visitorReq ? `${visitorReq.visitor_name} (Visitor)` : 'Visitor'; }
  if (pass.status === 'revoked') return deny('unauthorized', 'red', 'This pass has been revoked.', holder, pass);
  if ((pass.expires_at && new Date(pass.expires_at) < new Date()) || pass.status === 'expired') {
    db.prepare("UPDATE qr_passes SET status='expired' WHERE id = ? AND status='active'").run(pass.id);
    return deny('expired', 'amber', 'This pass has expired.', holder, pass);
  }
  if (pass.user_id) {
    const u = getUser(pass.user_id);
    if (!u || u.status !== 'active') return deny('unauthorized', 'red', 'Account is deactivated.', holder, pass);
  }
  if (visitorReq && visitorReq.status !== 'approved') return deny('unauthorized', 'red', 'Visitor request is not approved.', holder, pass);
  // Determine next event from the last successful scan of this pass.
  const last = db.prepare("SELECT * FROM access_logs WHERE pass_id = ? AND result='success' ORDER BY id DESC").get(pass.id);
  const nextEvent = last && last.event === 'entry' ? 'exit' : 'entry';
  if (last && (Date.now() - new Date(last.created_at.replace(' ', 'T') + 'Z').getTime()) < 45 * 1000) {
    return deny('duplicate', 'amber', 'Duplicate scan — this pass was just verified a moment ago.', holder, pass, { event: nextEvent });
  }
  if (pass.user_id) {
    const perm = ensurePermission(pass.user_id);
    if (nextEvent === 'entry' && !perm.can_enter) return deny('unauthorized', 'red', 'Entry permission is disabled for this account.', holder, pass, { event: nextEvent });
    if (nextEvent === 'exit' && !perm.can_exit) return deny('unauthorized', 'red', 'Exit permission is disabled for this account.', holder, pass, { event: nextEvent });
  }
  db.prepare('INSERT INTO access_logs (pass_id, user_id, visitor_request_id, holder_name, event, result, reason, gate, verified_by) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(pass.id, pass.user_id, pass.visitor_request_id, holder, nextEvent, 'success', '', gate, req.user.id);
  audit(req.user.id, 'ACCESS_GRANTED', `${holder} ${nextEvent} at ${gate}`);
  res.json({ ok: true, verdict: 'valid', color: 'green', message: `Verified — ${nextEvent === 'entry' ? 'entry' : 'exit'} recorded.`, holder, event: nextEvent });
});

app.get('/api/security/stats', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  const today = db.prepare(`SELECT
    SUM(CASE WHEN event='entry' AND result='success' THEN 1 ELSE 0 END) AS entries,
    SUM(CASE WHEN event='exit' AND result='success' THEN 1 ELSE 0 END) AS exits,
    SUM(CASE WHEN result='denied' THEN 1 ELSE 0 END) AS denied
    FROM access_logs WHERE date(created_at) = date('now')`).get();
  res.json({ entries: today.entries || 0, exits: today.exits || 0, deniedToday: today.denied || 0, occupancy: occupancy(),
    openEmergencies: db.prepare("SELECT COUNT(*) AS c FROM emergency_reports WHERE status != 'resolved'").get().c });
});
app.get('/api/security/activity', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  const q = String(req.query.q || '').trim();
  const rows = q
    ? db.prepare('SELECT * FROM access_logs WHERE holder_name LIKE ? OR reason LIKE ? OR gate LIKE ? ORDER BY id DESC LIMIT 100').all(`%${q}%`, `%${q}%`, `%${q}%`)
    : db.prepare('SELECT * FROM access_logs ORDER BY id DESC LIMIT 100').all();
  res.json({ activity: rows });
});
app.get('/api/security/emergencies', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  res.json({ reports: db.prepare('SELECT * FROM emergency_reports ORDER BY id DESC LIMIT 100').all() });
});
app.put('/api/security/emergencies/:id', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  const { status } = req.body || {};
  if (!['open', 'in-progress', 'resolved'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  db.prepare('UPDATE emergency_reports SET status = ? WHERE id = ?').run(status, req.params.id);
  audit(req.user.id, 'EMERGENCY_STATUS', `Report #${req.params.id} -> ${status}`);
  res.json({ message: 'Status updated.' });
});
app.get('/api/security/visitor-requests', auth, requireRole('Security Officer', 'Administrator'), (req, res) => {
  res.json({ requests: db.prepare('SELECT * FROM visitor_requests ORDER BY id DESC LIMIT 100').all() });
});

// ---------- admin ----------
const adminOnly = [auth, requireRole('Administrator')];
app.get('/api/admin/stats', ...adminOnly, (req, res) => {
  const c = (sql) => db.prepare(sql).get().c;
  res.json({
    totalUsers: c('SELECT COUNT(*) AS c FROM users'),
    students: c("SELECT COUNT(*) AS c FROM users WHERE role='Student'"),
    employees: c("SELECT COUNT(*) AS c FROM users WHERE role='Employee'"),
    securityOfficers: c("SELECT COUNT(*) AS c FROM users WHERE role='Security Officer'"),
    activeVisitors: c("SELECT COUNT(*) AS c FROM visitor_requests WHERE status='approved' AND pass_expires_at > datetime('now')"),
    pendingApprovals: c("SELECT COUNT(*) AS c FROM visitor_requests WHERE status='pending'"),
    openIncidents: c("SELECT COUNT(*) AS c FROM emergency_reports WHERE status != 'resolved'"),
    occupancy: occupancy(),
  });
});
app.get('/api/admin/users', ...adminOnly, (req, res) => {
  res.json({ users: db.prepare('SELECT id, name, email, phone, department, role, status, created_at FROM users ORDER BY id DESC').all() });
});
app.post('/api/admin/users', ...adminOnly, (req, res) => {
  const { name, email, phone = '', department = '', role, password } = req.body || {};
  const ALL = ['Student', 'Employee', 'Visitor', 'Security Officer', 'Administrator'];
  if (!name || !email || !ALL.includes(role) || !password || String(password).length < 8) return res.status(400).json({ error: 'Name, valid email, role and a password of at least 8 characters are required.' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase())) return res.status(409).json({ error: 'Email already exists.' });
  const info = db.prepare('INSERT INTO users (name, email, phone, department, role, password_hash) VALUES (?,?,?,?,?,?)')
    .run(name.trim(), email.toLowerCase(), phone, department, role, bcrypt.hashSync(password, 10));
  const user = getUser(info.lastInsertRowid);
  ensurePermission(user.id);
  if (role === 'Student' || role === 'Employee') createPass({ userId: user.id, type: 'personal' });
  audit(req.user.id, 'ADMIN_CREATE_USER', `Created ${role} ${email}`);
  res.status(201).json({ user: publicUser(user), message: 'User created.' });
});
app.put('/api/admin/users/:id', ...adminOnly, (req, res) => {
  const { name, phone, department, role, status } = req.body || {};
  const target = getUser(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  db.prepare('UPDATE users SET name = ?, phone = ?, department = ?, role = ?, status = ? WHERE id = ?')
    .run(name ?? target.name, phone ?? target.phone, department ?? target.department, role ?? target.role, status ?? target.status, target.id);
  audit(req.user.id, 'ADMIN_UPDATE_USER', `Updated user #${target.id}`);
  res.json({ user: publicUser(getUser(target.id)), message: 'User updated.' });
});
app.put('/api/admin/permissions/:userId', ...adminOnly, (req, res) => {
  const target = getUser(req.params.userId);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const { canEnter, canExit, areas } = req.body || {};
  const cur = ensurePermission(target.id);
  db.prepare('UPDATE access_permissions SET can_enter = ?, can_exit = ?, areas = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
    .run(canEnter === undefined ? cur.can_enter : canEnter ? 1 : 0, canExit === undefined ? cur.can_exit : canExit ? 1 : 0, areas ?? cur.areas, target.id);
  audit(req.user.id, 'ADMIN_PERMISSION', `Permissions updated for user #${target.id}`);
  res.json({ permission: ensurePermission(target.id), message: 'Permissions updated.' });
});
app.get('/api/admin/visitor-requests', ...adminOnly, (req, res) => {
  res.json({ requests: db.prepare('SELECT * FROM visitor_requests ORDER BY id DESC').all() });
});
app.put('/api/admin/visitor-requests/:id', ...adminOnly, (req, res) => {
  const { decision } = req.body || {};
  const vr = db.prepare('SELECT * FROM visitor_requests WHERE id = ?').get(req.params.id);
  if (!vr) return res.status(404).json({ error: 'Request not found.' });
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: 'Decision must be approved or rejected.' });
  if (vr.status !== 'pending') return res.status(400).json({ error: 'This request has already been decided.' });
  let expires = null;
  if (decision === 'approved') {
    const arrival = new Date(vr.arrival);
    let exp = new Date(arrival.getTime() + 12 * 3600 * 1000);
    if (isNaN(arrival.getTime()) || exp < new Date()) exp = new Date(Date.now() + 12 * 3600 * 1000);
    expires = exp.toISOString();
    db.prepare("UPDATE visitor_requests SET status='approved', decided_by=?, decided_at=datetime('now'), pass_expires_at=? WHERE id=?").run(req.user.id, expires, vr.id);
    createPass({ visitorRequestId: vr.id, type: 'visitor', expiresAt: expires });
    if (vr.applicant_user_id) db.prepare('INSERT INTO notifications (user_id, message) VALUES (?,?)').run(vr.applicant_user_id, `Your visitor pass for ${vr.visitor_name} was approved. It expires at ${expires}.`);
  } else {
    db.prepare("UPDATE visitor_requests SET status='rejected', decided_by=?, decided_at=datetime('now') WHERE id=?").run(req.user.id, vr.id);
    if (vr.applicant_user_id) db.prepare('INSERT INTO notifications (user_id, message) VALUES (?,?)').run(vr.applicant_user_id, `Your visitor request for ${vr.visitor_name} was rejected.`);
  }
  audit(req.user.id, 'VISITOR_DECISION', `Request #${vr.id} ${decision}`);
  res.json({ request: db.prepare('SELECT * FROM visitor_requests WHERE id = ?').get(vr.id), message: `Request ${decision}.` });
});
app.get('/api/admin/passes', ...adminOnly, (req, res) => {
  const rows = db.prepare(`SELECT p.*, u.name AS user_name, v.visitor_name FROM qr_passes p
    LEFT JOIN users u ON u.id = p.user_id LEFT JOIN visitor_requests v ON v.id = p.visitor_request_id ORDER BY p.id DESC LIMIT 200`).all();
  res.json({ passes: rows });
});
app.post('/api/admin/passes/:id/revoke', ...adminOnly, (req, res) => {
  db.prepare("UPDATE qr_passes SET status='revoked' WHERE id = ?").run(req.params.id);
  audit(req.user.id, 'PASS_REVOKE', `Pass #${req.params.id} revoked`);
  res.json({ message: 'Pass revoked.' });
});
app.post('/api/admin/announcements', ...adminOnly, (req, res) => {
  const { title, body } = req.body || {};
  if (!title || !body) return res.status(400).json({ error: 'Title and body are required.' });
  const info = db.prepare('INSERT INTO announcements (title, body, created_by) VALUES (?,?,?)').run(title, body, req.user.id);
  audit(req.user.id, 'ANNOUNCEMENT', title);
  res.status(201).json({ announcement: db.prepare('SELECT * FROM announcements WHERE id = ?').get(info.lastInsertRowid), message: 'Announcement published.' });
});
app.get('/api/admin/emergencies', ...adminOnly, (req, res) => {
  res.json({ reports: db.prepare('SELECT * FROM emergency_reports ORDER BY id DESC').all() });
});
app.get('/api/admin/audit', ...adminOnly, (req, res) => {
  res.json({ logs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200').all() });
});
app.get('/api/admin/locations', ...adminOnly, (req, res) => {
  res.json({ locations: db.prepare('SELECT * FROM campus_locations ORDER BY id').all() });
});
app.post('/api/admin/locations', ...adminOnly, (req, res) => {
  const { name, type = 'building', description = '', lat = null, lng = null } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Location name is required.' });
  const info = db.prepare('INSERT INTO campus_locations (name, type, description, lat, lng) VALUES (?,?,?,?,?)').run(name, type, description, lat, lng);
  res.status(201).json({ location: db.prepare('SELECT * FROM campus_locations WHERE id = ?').get(info.lastInsertRowid), message: 'Location added.' });
});
app.get('/api/admin/analytics', ...adminOnly, (req, res) => {
  const from = req.query.from || '2000-01-01';
  const to = req.query.to || '2999-12-31';
  const daily = db.prepare(`SELECT date(created_at) AS day,
      SUM(CASE WHEN event='entry' AND result='success' THEN 1 ELSE 0 END) AS entries,
      SUM(CASE WHEN event='exit' AND result='success' THEN 1 ELSE 0 END) AS exits
    FROM access_logs WHERE date(created_at) BETWEEN date(?) AND date(?) GROUP BY day ORDER BY day DESC LIMIT 14`).all(from, to).reverse();
  const weeklyVisitors = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS requests,
      SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS approved
    FROM visitor_requests WHERE date(created_at) >= date('now','-27 days') GROUP BY day ORDER BY day`).all();
  const roleDist = db.prepare('SELECT role AS name, COUNT(*) AS value FROM users GROUP BY role').all();
  const approvalStats = db.prepare('SELECT status AS name, COUNT(*) AS value FROM visitor_requests GROUP BY status').all();
  const incidentStats = db.prepare('SELECT category AS name, COUNT(*) AS value FROM emergency_reports GROUP BY category').all();
  res.json({ daily, weeklyVisitors, roleDist, approvalStats, incidentStats, occupancy: occupancy() });
});
app.get('/api/admin/reports/access.csv', ...adminOnly, (req, res) => {
  const from = req.query.from || '2000-01-01';
  const to = req.query.to || '2999-12-31';
  const rows = db.prepare(`SELECT id, holder_name, event, result, reason, gate, created_at FROM access_logs
    WHERE date(created_at) BETWEEN date(?) AND date(?) ORDER BY id DESC`).all(from, to);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['id,holder,event,result,reason,gate,created_at', ...rows.map(r => [r.id, r.holder_name, r.event, r.result, r.reason, r.gate, r.created_at].map(esc).join(','))].join('\n');
  audit(req.user.id, 'REPORT_EXPORT', 'Access report CSV exported');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="access-report.csv"');
  res.send(csv);
});
app.get('/api/my/notifications', auth, (req, res) => {
  res.json({ notifications: db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(req.user.id) });
});

// ---------- equipment tracking ----------
const staffOnly = [auth, requireRole('Administrator', 'Security Officer')];

function equipmentList() {
  return db.prepare(`SELECT e.*, (e.total_qty - COALESCE(SUM(CASE WHEN l.id IS NOT NULL AND l.returned_at IS NULL THEN l.qty ELSE 0 END), 0)) AS available_qty
    FROM equipment e LEFT JOIN equipment_loans l ON l.equipment_id = e.id
    GROUP BY e.id ORDER BY e.name`).all();
}
function availableQty(equipmentId) {
  const row = db.prepare(`SELECT (e.total_qty - COALESCE(SUM(l.qty), 0)) AS available
    FROM equipment e LEFT JOIN equipment_loans l ON l.equipment_id = e.id AND l.returned_at IS NULL
    WHERE e.id = ? GROUP BY e.id`).get(equipmentId);
  return row ? row.available : 0;
}
const loanStatus = (l) => (l.returned_at ? 'returned' : (l.due_at && new Date(l.due_at) < new Date() ? 'overdue' : 'borrowed'));
const withLoanStatus = (l) => ({ ...l, status: loanStatus(l) });

app.get('/api/equipment', auth, (req, res) => {
  res.json({ equipment: equipmentList() });
});
app.post('/api/equipment/:id/borrow', auth, (req, res) => {
  const { qty = 1, purpose = '', dueHours = 24 } = req.body || {};
  const item = db.prepare('SELECT * FROM equipment WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Equipment not found.' });
  if (item.status !== 'available') return res.status(400).json({ error: `This item is marked as "${item.status}" and cannot be borrowed right now.` });
  const q = parseInt(qty, 10);
  if (!q || q < 1) return res.status(400).json({ error: 'Quantity must be at least 1.' });
  const available = availableQty(item.id);
  if (q > available) return res.status(400).json({ error: `Only ${available} of "${item.name}" available right now.` });
  const hours = Number(dueHours) > 0 ? Number(dueHours) : 24;
  const dueAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  const info = db.prepare('INSERT INTO equipment_loans (equipment_id, user_id, qty, purpose, due_at) VALUES (?,?,?,?,?)')
    .run(item.id, req.user.id, q, String(purpose || ''), dueAt);
  audit(req.user.id, 'EQUIPMENT_BORROW', `Borrowed ${q} x ${item.name} (due ${dueAt})`);
  res.status(201).json({ loan: withLoanStatus(db.prepare('SELECT * FROM equipment_loans WHERE id = ?').get(info.lastInsertRowid)), message: `${item.name} borrowed — please return it by ${new Date(dueAt).toLocaleString()}.` });
});
app.get('/api/equipment/my-loans', auth, (req, res) => {
  const rows = db.prepare(`SELECT l.*, e.name AS equipment_name, e.category AS equipment_category, e.location AS equipment_location
    FROM equipment_loans l JOIN equipment e ON e.id = l.equipment_id
    WHERE l.user_id = ? ORDER BY l.id DESC`).all(req.user.id);
  res.json({ loans: rows.map(withLoanStatus) });
});
app.post('/api/equipment/loans/:id/return', auth, (req, res) => {
  const loan = db.prepare('SELECT * FROM equipment_loans WHERE id = ?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Loan not found.' });
  if (loan.returned_at) return res.status(400).json({ error: 'This item has already been returned.' });
  if (loan.user_id !== req.user.id && !['Administrator', 'Security Officer'].includes(req.user.role)) {
    return res.status(403).json({ error: 'You can only return equipment that you borrowed.' });
  }
  db.prepare("UPDATE equipment_loans SET returned_at = datetime('now') WHERE id = ?").run(loan.id);
  const item = db.prepare('SELECT name FROM equipment WHERE id = ?').get(loan.equipment_id);
  audit(req.user.id, 'EQUIPMENT_RETURN', `Returned loan #${loan.id} (${item ? item.name : 'equipment'})`);
  res.json({ loan: withLoanStatus(db.prepare('SELECT * FROM equipment_loans WHERE id = ?').get(loan.id)), message: 'Item marked as returned. Thank you!' });
});
app.get('/api/equipment/loans', ...staffOnly, (req, res) => {
  const rows = db.prepare(`SELECT l.*, e.name AS equipment_name, u.name AS user_name, u.email AS user_email, u.role AS user_role
    FROM equipment_loans l JOIN equipment e ON e.id = l.equipment_id JOIN users u ON u.id = l.user_id
    ORDER BY l.id DESC LIMIT 200`).all();
  res.json({ loans: rows.map(withLoanStatus) });
});
app.post('/api/equipment', ...adminOnly, (req, res) => {
  const { name, category = '', total_qty = 1, location = '' } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Equipment name is required.' });
  const q = parseInt(total_qty, 10);
  if (isNaN(q) || q < 0) return res.status(400).json({ error: 'Total quantity must be 0 or more.' });
  const info = db.prepare('INSERT INTO equipment (name, category, total_qty, location) VALUES (?,?,?,?)')
    .run(String(name).trim(), String(category || ''), q, String(location || ''));
  audit(req.user.id, 'EQUIPMENT_ADD', `Added equipment ${name} (qty ${q})`);
  res.status(201).json({ item: db.prepare('SELECT * FROM equipment WHERE id = ?').get(info.lastInsertRowid), message: 'Equipment added.' });
});
app.put('/api/equipment/:id', ...adminOnly, (req, res) => {
  const item = db.prepare('SELECT * FROM equipment WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Equipment not found.' });
  const { total_qty, status, location } = req.body || {};
  if (status !== undefined && !['available', 'maintenance', 'retired'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const q = total_qty === undefined ? item.total_qty : parseInt(total_qty, 10);
  if (isNaN(q) || q < 0) return res.status(400).json({ error: 'Total quantity must be 0 or more.' });
  db.prepare('UPDATE equipment SET total_qty = ?, status = ?, location = ? WHERE id = ?')
    .run(q, status ?? item.status, location ?? item.location, item.id);
  audit(req.user.id, 'EQUIPMENT_UPDATE', `Updated equipment #${item.id} (${item.name})`);
  res.json({ item: db.prepare('SELECT * FROM equipment WHERE id = ?').get(item.id), message: 'Equipment updated.' });
});

// ---------- security alerts ----------
app.get('/api/admin/alerts', ...staffOnly, (req, res) => {
  const alerts = db.prepare('SELECT * FROM alerts ORDER BY id DESC LIMIT 50').all();
  const unacknowledged = db.prepare('SELECT COUNT(*) AS c FROM alerts WHERE acknowledged = 0').get().c;
  res.json({ alerts, unacknowledged });
});
app.post('/api/admin/alerts/:id/ack', ...staffOnly, (req, res) => {
  const a = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Alert not found.' });
  db.prepare('UPDATE alerts SET acknowledged = 1 WHERE id = ?').run(a.id);
  audit(req.user.id, 'ALERT_ACK', `Alert #${a.id} acknowledged`);
  res.json({ message: 'Alert acknowledged.' });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'Access360', time: nowISO() }));

seedDemo();
// Serve the production frontend build (client/dist) when it exists, so the
// whole app can run as a single server in production (Render/Railway/VPS).
// In local dev this folder may not exist — Vite serves the frontend instead.
const DIST_DIR = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(DIST_DIR, 'index.html')));
}

if (require.main === module) {
  app.listen(PORT, () => console.log(`[Access360] Server running on http://localhost:${PORT}`));
}
module.exports = app;
