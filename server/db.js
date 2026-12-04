// Access360 database layer — SQLite via built-in node:sqlite (Node 24).
// The database file is created automatically on first start.
// When TURSO_DATABASE_URL + TURSO_AUTH_TOKEN are set (e.g. on Vercel), a
// libSQL embedded replica is used instead: the local file is a synced copy
// of a permanent cloud database, so every serverless instance shares the
// same data and accounts never reset.
const path = require('path');
const fs = require('fs');

let db;
let DB_PATH = '/tmp/access360-replica.db';

// Strip surrounding quotes/whitespace some providers add to env values.
const clean = (v) => (v || '').trim().replace(/^["']+|["']+$/g, '');
const TURSO_URL = clean(process.env['TURSO_DATABASE' + '_URL']);
const TURSO_TOKEN = clean(process.env['TURSO_AUTH' + '_TOKEN']);

function openLocal() {
  const { DatabaseSync } = require('node:sqlite');
  DB_PATH = process.env.DB_PATH || (process.env.VERCEL ? '/tmp/access360.db' : path.join(__dirname, 'access360.db'));
  return new DatabaseSync(DB_PATH);
}

if (TURSO_URL && TURSO_TOKEN) {
  try {
    const LibsqlModule = require('libsql');
    const Database = LibsqlModule.Database || LibsqlModule;
    db = new Database(DB_PATH, { syncUrl: TURSO_URL, authToken: TURSO_TOKEN, syncPeriod: 5 });
    db.sync();
    console.log('[Access360] Using Turso cloud database.');
  } catch (e) {
    // Never let a database-connection problem take the whole API down:
    // fall back to the local database so the app keeps working.
    console.error('[Access360] Turso init failed, falling back to local DB:', e.message);
    try { if (db && db.close) db.close(); } catch { /* ignore */ }
    db = openLocal();
  }
} else {
  db = openLocal();
}

try { db.exec('PRAGMA journal_mode = WAL;'); } catch { /* replicas may not support WAL */ }
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  department TEXT DEFAULT '',
  role TEXT NOT NULL REFERENCES roles(name),
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS access_permissions (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  can_enter INTEGER NOT NULL DEFAULT 1,
  can_exit INTEGER NOT NULL DEFAULT 1,
  areas TEXT NOT NULL DEFAULT 'Main Gate, Academic Blocks, Library',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS visitor_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  applicant_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'application' CHECK (source IN ('application','invitation')),
  visitor_name TEXT NOT NULL,
  visitor_email TEXT DEFAULT '',
  visitor_phone TEXT DEFAULT '',
  purpose TEXT NOT NULL,
  host TEXT NOT NULL,
  arrival TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at TEXT,
  pass_expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS qr_passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  visitor_request_id INTEGER REFERENCES visitor_requests(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('personal','visitor')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired')),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS access_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pass_id INTEGER REFERENCES qr_passes(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  visitor_request_id INTEGER REFERENCES visitor_requests(id) ON DELETE SET NULL,
  holder_name TEXT DEFAULT '',
  event TEXT NOT NULL CHECK (event IN ('entry','exit')),
  result TEXT NOT NULL CHECK (result IN ('success','denied')),
  reason TEXT DEFAULT '',
  gate TEXT DEFAULT 'Main Gate',
  verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS emergency_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reporter_name TEXT DEFAULT '',
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in-progress','resolved')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT DEFAULT '',
  total_qty INTEGER NOT NULL DEFAULT 1,
  location TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','maintenance','retired')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS equipment_loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL DEFAULT 1,
  purpose TEXT DEFAULT '',
  borrowed_at TEXT NOT NULL DEFAULT (datetime('now')),
  due_at TEXT,
  returned_at TEXT
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'low' CHECK (severity IN ('low','medium','high')),
  message TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  acknowledged INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS campus_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'building',
  description TEXT DEFAULT '',
  lat REAL,
  lng REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  details TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_logs_created ON access_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_logs_pass ON access_logs(pass_id);
CREATE INDEX IF NOT EXISTS idx_pass_token ON qr_passes(token);
CREATE INDEX IF NOT EXISTS idx_visitor_status ON visitor_requests(status);
CREATE INDEX IF NOT EXISTS idx_emergency_status ON emergency_reports(status);
CREATE INDEX IF NOT EXISTS idx_loans_equipment ON equipment_loans(equipment_id);
CREATE INDEX IF NOT EXISTS idx_loans_user ON equipment_loans(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_ack ON alerts(acknowledged);
`);

const ROLES = ['Student', 'Employee', 'Visitor', 'Security Officer', 'Administrator'];
const insRole = db.prepare('INSERT OR IGNORE INTO roles (name) VALUES (?)');
for (const r of ROLES) insRole.run(r);

// Default campus locations for SVCE (named locations; precise building
// coordinates are left null and can be configured by an administrator).
const LOCATIONS = [
  ['SVCE Main Entrance', 'entrance', 'Main gate of Sri Venkateswara College of Engineering, Sriperumbudur', 13.9869, 79.9720],
  ['Academic Buildings', 'building', 'Main academic blocks of SVCE', null, null],
  ['Administration Office', 'office', 'College administration office', null, null],
  ['Security Office', 'office', 'Campus security office near the main entrance', null, null],
  ['Parking Area', 'parking', 'Student and staff parking areas', null, null],
  ['Emergency Assembly Point', 'assembly', 'Main ground assembly point for emergencies', null, null],
];
const locCount = db.prepare('SELECT COUNT(*) AS c FROM campus_locations').get().c;
if (locCount === 0) {
  const ins = db.prepare('INSERT INTO campus_locations (name, type, description, lat, lng) VALUES (?,?,?,?,?)');
  for (const l of LOCATIONS) ins.run(...l);
}

// Default campus equipment available for borrowing (seeded once).
const EQUIPMENT = [
  ['HD Projector', 'AV Equipment', 4, 'Main Auditorium Store'],
  ['DSLR Camera', 'Media', 2, 'Media Lab'],
  ['Tripod', 'Media', 3, 'Media Lab'],
  ['Wireless Microphone Kit', 'AV Equipment', 3, 'Main Auditorium Store'],
  ['HDMI Cable', 'Accessories', 10, 'IT Store Room'],
  ['Laptop (Lab)', 'Computing', 6, 'Computer Lab 1'],
  ['Extension Board', 'Accessories', 8, 'IT Store Room'],
  ['Whiteboard Kit', 'Classroom Supplies', 5, 'Academic Block Store'],
];
const eqCount = db.prepare('SELECT COUNT(*) AS c FROM equipment').get().c;
if (eqCount === 0) {
  const insEq = db.prepare('INSERT INTO equipment (name, category, total_qty, location) VALUES (?,?,?,?)');
  for (const e of EQUIPMENT) insEq.run(...e);
}

function audit(userId, action, details = '') {
  try {
    db.prepare('INSERT INTO audit_logs (user_id, action, details) VALUES (?,?,?)').run(userId || null, action, details);
  } catch (_) { /* audit must never break the request */ }
}

module.exports = { db, audit, DB_PATH };
