import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck, LayoutDashboard, QrCode, History, Siren, Map as MapIcon, UserCog, LogOut,
  TicketPlus, Bell, Menu, X, ShieldAlert, Settings2, Package,
} from 'lucide-react';
import { api, getStoredUser, clearSession } from '../api';
import { useToast, Spinner, EmptyState, StatusPill } from '../components/ui';
import { CampusMap, EmergencyForm, Announcements } from '../components/common';
import SecurityPanel from '../components/SecurityPanel';
import AdminPanel from '../components/AdminPanel';
import EquipmentPanel from '../components/EquipmentPanel';
import AlertsPanel from '../components/AlertsPanel';

function IdCard({ user }) {
  return (
    <div className="glass p-5 relative overflow-hidden">
      <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-pink-500/10" />
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-300 font-bold">
        <ShieldCheck size={15} /> Access360 Digital ID
      </div>
      <div className="flex items-center gap-4 mt-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-pink-500 flex items-center justify-center text-xl font-extrabold text-white shrink-0">
          {user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-white font-bold text-lg leading-tight truncate">{user.name}</p>
          <p className="text-slate-400 text-sm">{user.role} · {user.department || '—'}</p>
          <p className="text-slate-500 text-sm truncate">{user.email}</p>
          <p className="text-slate-500 text-sm">{user.phone || ''}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <StatusPill status={user.status} />
        <span className="text-xs text-slate-500">Member since {new Date(user.created_at.replace(' ', 'T') + 'Z').toLocaleDateString()}</span>
      </div>
    </div>
  );
}

function QrPassCard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api('/my/pass').then(setData).catch((e) => { setErr(e.message); });
  }, []);
  if (err) return <div className="glass p-5 text-slate-400 text-sm">{err}</div>;
  if (!data) return <div className="glass p-5"><Spinner label="Loading your QR pass…" /></div>;
  const { pass, permission } = data;
  return (
    <div className="glass p-5 text-center">
      <h3 className="font-bold text-white flex items-center justify-center gap-2"><QrCode className="text-fuchsia-400" size={19} /> My QR Access Pass</h3>
      <img src={pass.qr} alt="Your personal QR access pass" className="mx-auto mt-4 rounded-xl bg-white p-1 w-52 h-52" />
      <p className="font-mono text-[11px] text-slate-500 mt-3 break-all px-2">{pass.token}</p>
      <div className="mt-3 flex items-center justify-center gap-2">
        <StatusPill status={pass.status} />
        <span className="text-xs text-slate-400">Entry: {permission.can_enter ? 'Allowed' : 'Blocked'} · Exit: {permission.can_exit ? 'Allowed' : 'Blocked'}</span>
      </div>
      <p className="text-xs text-slate-500 mt-2">Show this at the gate. Security verifies it on the server — the QR contains only a secure token, no personal data.</p>
      <button className="btn-ghost !py-1.5 !px-3 text-xs mt-3" onClick={() => { navigator.clipboard?.writeText(pass.token); toast('Pass token copied.'); }}>Copy Token</button>
    </div>
  );
}

function HistoryList() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/my/history').then((d) => setRows(d.history)).catch(() => setRows([])); }, []);
  if (!rows) return <div className="glass p-5"><Spinner /></div>;
  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-3"><History className="text-fuchsia-400" size={19} /> My Entry / Exit History</h3>
      {rows.length === 0 ? <EmptyState icon={History} title="No gate activity yet" text="Your verified entries and exits will appear here." /> : (
        <ul className="space-y-2 text-sm max-h-80 overflow-auto pr-1">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2">
              <span className="capitalize font-medium text-slate-200">{r.event} <span className="text-slate-500 normal-case">· {r.gate}</span></span>
              <span className="flex items-center gap-2"><span className="text-slate-500 text-xs">{new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span><StatusPill status={r.result} /></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProfileForm({ user, setUser }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', department: user.department || '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await api('/profile', { method: 'PUT', body: form });
      localStorage.setItem('a360_user', JSON.stringify(d.user));
      setUser(d.user);
      toast(d.message);
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-4"><UserCog className="text-fuchsia-400" size={19} /> Profile Settings</h3>
      <div className="grid sm:grid-cols-3 gap-4">
        <div><label className="lbl" htmlFor="pf-name">Full name</label><input id="pf-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div><label className="lbl" htmlFor="pf-phone">Phone</label><input id="pf-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><label className="lbl" htmlFor="pf-dept">Department / Organization</label><input id="pf-dept" className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
      </div>
      <p className="text-xs text-slate-500 mt-3">Email and role cannot be changed here — contact the administrator for those.</p>
      <button className="btn-primary mt-4" disabled={busy}>{busy ? <span className="spinner" /> : 'Save Changes'}</button>
    </form>
  );
}

function VisitorSection({ user }) {
  const toast = useToast();
  const isEmployee = user.role === 'Employee';
  const [form, setForm] = useState({ visitorName: '', visitorEmail: '', visitorPhone: '', purpose: '', host: '', arrival: '' });
  const [requests, setRequests] = useState([]);
  const [pass, setPass] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const d = await api('/visitor/my');
      setRequests(d.requests);
      const p = await api('/visitor/my/pass').catch(() => null);
      setPass(p ? p.pass : null);
    } catch { /* ignore */ }
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = isEmployee ? form : { purpose: form.purpose, host: form.host, arrival: form.arrival };
      const d = await api('/visitor/apply', { method: 'POST', body });
      toast(d.message);
      setForm({ visitorName: '', visitorEmail: '', visitorPhone: '', purpose: '', host: '', arrival: '' });
      load();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="glass p-5">
        <h3 className="font-bold text-white flex items-center gap-2 mb-1"><TicketPlus className="text-fuchsia-400" size={19} /> {isEmployee ? 'Invite a Visitor' : 'Apply for a Visitor Pass'}</h3>
        <p className="text-sm text-slate-400 mb-4">{isEmployee ? 'Submit an invitation request — an administrator approves it and a temporary QR pass is issued.' : 'Apply for your campus visit. After admin approval, your temporary QR pass appears here.'}</p>
        <div className="grid sm:grid-cols-2 gap-4">
          {isEmployee && <>
            <div><label className="lbl">Visitor name</label><input className="input" required value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} /></div>
            <div><label className="lbl">Visitor email</label><input className="input" type="email" value={form.visitorEmail} onChange={(e) => setForm({ ...form, visitorEmail: e.target.value })} /></div>
            <div><label className="lbl">Visitor phone</label><input className="input" value={form.visitorPhone} onChange={(e) => setForm({ ...form, visitorPhone: e.target.value })} /></div>
          </>}
          <div><label className="lbl">Purpose of visit</label><input className="input" required placeholder="e.g. Admission enquiry" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></div>
          <div><label className="lbl">Person / department to visit</label><input className="input" required placeholder="e.g. Admissions Office" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} /></div>
          <div><label className="lbl">Expected arrival</label><input className="input" type="datetime-local" required value={form.arrival} onChange={(e) => setForm({ ...form, arrival: e.target.value })} /></div>
        </div>
        <button className="btn-primary mt-4" disabled={busy}>{busy ? <span className="spinner" /> : (isEmployee ? 'Submit Invitation' : 'Submit Application')}</button>
      </form>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <div className="glass p-5">
          <h3 className="font-bold text-white mb-3">{isEmployee ? 'My Invitation Requests' : 'My Applications'}</h3>
          {requests.length === 0 ? <EmptyState title="Nothing submitted yet" /> : (
            <ul className="space-y-2.5 text-sm">
              {requests.map((r) => (
                <li key={r.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5">
                  <div className="flex justify-between gap-2"><span className="font-semibold text-slate-100">{r.visitor_name}</span><StatusPill status={r.status} /></div>
                  <p className="text-slate-400">{r.purpose} · Visiting: {r.host}</p>
                  <p className="text-slate-500 text-xs">Arrival: {new Date(r.arrival).toLocaleString()}{r.pass_expires_at ? ` · Pass valid until: ${new Date(r.pass_expires_at).toLocaleString()}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="glass p-5 text-center">
          <h3 className="font-bold text-white flex items-center justify-center gap-2"><QrCode className="text-fuchsia-400" size={19} /> Temporary Visitor Pass</h3>
          {!pass ? <EmptyState icon={QrCode} title="No pass issued yet" text="Your QR pass appears here once a request is approved. Passes expire automatically and cannot be reused after expiry or revocation." /> : (
            <>
              <img src={pass.qr} alt="Temporary visitor QR pass" className="mx-auto mt-4 rounded-xl bg-white p-1 w-52 h-52" />
              <div className="mt-3 flex items-center justify-center gap-2">
                <StatusPill status={pass.status} />
                <span className="text-xs text-slate-400">{pass.expires_at ? `Valid until ${new Date(pass.expires_at).toLocaleString()}` : ''}</span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 mt-2 break-all px-2">{pass.token}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Notifications() {
  const [items, setItems] = useState([]);
  useEffect(() => { api('/my/notifications').then((d) => setItems(d.notifications)).catch(() => {}); }, []);
  if (items.length === 0) return null;
  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-3"><Bell className="text-fuchsia-400" size={19} /> Notifications</h3>
      <ul className="space-y-2 text-sm text-slate-300">
        {items.map((n) => <li key={n.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2">{n.message}<span className="block text-xs text-slate-500 mt-0.5">{new Date(n.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span></li>)}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(getStoredUser());
  const [tab, setTab] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [myReports, setMyReports] = useState([]);
  const [alertCount, setAlertCount] = useState(0);

  const loadReports = () => api('/my/emergencies').then((d) => setMyReports(d.reports)).catch(() => {});
  useEffect(() => { loadReports(); }, []);

  const storedRole = user?.role;
  useEffect(() => {
    if (storedRole === 'Administrator' || storedRole === 'Security Officer') {
      api('/admin/alerts').then((d) => setAlertCount(d.unacknowledged)).catch(() => {});
    }
  }, [storedRole]);

  if (!user) return null;
  const role = user.role;
  const isStaff = role === 'Security Officer';
  const isAdmin = role === 'Administrator';

  const NAV = [
    { id: 'home', label: 'Overview', icon: LayoutDashboard },
    ...(['Student', 'Employee'].includes(role) ? [{ id: 'pass', label: 'My QR Pass', icon: QrCode }] : []),
    ...(role === 'Visitor' || role === 'Employee' ? [{ id: 'visitor', label: role === 'Employee' ? 'Visitor Invitations' : 'Visitor Pass', icon: TicketPlus }] : []),
    ...(isStaff ? [{ id: 'security', label: 'Security Console', icon: ShieldAlert, badge: alertCount }] : []),
    ...(isAdmin ? [{ id: 'admin', label: 'Admin Console', icon: Settings2, badge: alertCount }] : []),
    { id: 'equipment', label: 'Equipment', icon: Package },
    { id: 'history', label: 'Access History', icon: History },
    { id: 'emergency', label: 'Emergency', icon: Siren },
    { id: 'map', label: 'Campus Map', icon: MapIcon },
    { id: 'profile', label: 'Profile', icon: UserCog },
  ];

  const logout = () => { clearSession(); toast('Logged out. Stay safe!', 'info'); navigate('/login'); };
  const go = (id) => { setTab(id); setMobileOpen(false); };

  return (
    <div className="min-h-screen lg:flex" style={{ background: 'radial-gradient(900px 460px at 90% -10%, rgba(217, 70, 239,.22), transparent 60%), #0d0616' }}>
      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 z-40 h-screen w-64 shrink-0 bg-[#071228]/95 backdrop-blur-xl border-r border-fuchsia-500/10 p-5 flex flex-col transition-transform ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 text-white"><ShieldCheck size={20} /></span>
          <span className="leading-tight">
            <span className="block font-extrabold text-white">Access<span className="text-fuchsia-400">360</span></span>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-400">Smarter Access. Safer Campus.</span>
          </span>
        </div>
        <div className="mt-6 glass !rounded-xl p-3.5">
          <p className="font-semibold text-white text-sm truncate">{user.name}</p>
          <p className="text-xs text-slate-400">{role}</p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
        <nav className="mt-6 space-y-1.5 flex-1 overflow-auto">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => go(n.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition ${tab === n.id ? 'bg-gradient-to-r from-violet-600/80 to-fuchsia-600/70 text-white' : 'text-slate-300 hover:bg-fuchsia-500/10'}`}>
              <n.icon size={17} /> {n.label}
              {n.badge > 0 && <span className="ml-auto inline-block px-2 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-bold">{n.badge}</span>}
            </button>
          ))}
        </nav>
        <button onClick={logout} className="btn-ghost w-full mt-4"><LogOut size={16} /> Logout</button>
      </aside>
      {mobileOpen && <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1200px] mx-auto w-full">
        <div className="flex items-center gap-3 lg:hidden mb-4">
          <button className="btn-ghost !p-2" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <span className="font-extrabold text-white">Access<span className="text-fuchsia-400">360</span></span>
          <button className="ml-auto text-slate-300" onClick={() => setMobileOpen(false)} aria-label="Close menu">{mobileOpen ? <X /> : null}</button>
        </div>

        {tab === 'home' && (
          <div className="space-y-6 anim-fade-up">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome, {user.name.split(' ')[0]} 👋</h1>
              <p className="text-slate-400 mt-1">
                {role === 'Student' && 'Your digital ID, QR pass, announcements and campus safety tools — all in one place.'}
                {role === 'Employee' && 'Your digital ID, QR pass, visitor invitations and campus safety tools.'}
                {role === 'Visitor' && 'Apply for your visitor pass, track approval and get campus directions.'}
                {role === 'Security Officer' && 'Monitor the gate, verify passes and respond to emergency reports.'}
                {role === 'Administrator' && 'Manage users, visitor approvals, passes, announcements and campus security analytics.'}
              </p>
            </div>
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <IdCard user={user} />
              {['Student', 'Employee'].includes(role) ? <QrPassCard /> : <Announcements />}
            </div>
            <Notifications />
            {['Student', 'Employee'].includes(role) && <Announcements />}
            {isStaff && <AlertsPanel onCountChange={setAlertCount} />}
            {isStaff && <SecurityPanel />}
            {isAdmin && <AlertsPanel onCountChange={setAlertCount} />}
            {isAdmin && <AdminPanel />}
          </div>
        )}

        {tab === 'pass' && ['Student', 'Employee'].includes(role) && (
          <div className="grid lg:grid-cols-2 gap-6 items-start anim-fade-up">
            <IdCard user={user} />
            <QrPassCard />
          </div>
        )}

        {tab === 'visitor' && (role === 'Visitor' || role === 'Employee') && <div className="anim-fade-up"><VisitorSection user={user} /></div>}
        {tab === 'security' && isStaff && <div className="anim-fade-up space-y-6"><AlertsPanel onCountChange={setAlertCount} /><SecurityPanel /></div>}
        {tab === 'admin' && isAdmin && <div className="anim-fade-up space-y-6"><AlertsPanel onCountChange={setAlertCount} /><AdminPanel /></div>}
        {tab === 'equipment' && <div className="anim-fade-up"><EquipmentPanel /></div>}
        {tab === 'history' && <div className="anim-fade-up"><HistoryList /></div>}

        {tab === 'emergency' && (
          <div className="space-y-6 anim-fade-up">
            <EmergencyForm onDone={loadReports} />
            <div className="glass p-5">
              <h3 className="font-bold text-white mb-3">My Reports</h3>
              {myReports.length === 0 ? <EmptyState icon={Siren} title="No reports submitted" text="Your submitted incident reports and their status will appear here." /> : (
                <ul className="space-y-2 text-sm">
                  {myReports.map((r) => (
                    <li key={r.id} className="flex flex-wrap justify-between gap-2 bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2">
                      <span><b className="text-slate-200">{r.category}</b> <span className="text-slate-400">— {r.description}</span>
                        <span className="block text-xs text-slate-500">{r.location || 'Location not given'} · Priority: {r.priority} · {new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span></span>
                      <StatusPill status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'map' && <div className="anim-fade-up"><CampusMap /></div>}
        {tab === 'profile' && <div className="anim-fade-up"><ProfileForm user={user} setUser={setUser} /></div>}
      </main>
    </div>
  );
}
