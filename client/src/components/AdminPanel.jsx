import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import {
  Users, GraduationCap, Briefcase, UserCheck, Clock3, Siren, Building, Download, Plus, Ban, Megaphone, ScrollText, MapPin, Package, ClipboardList,
} from 'lucide-react';
import { api, downloadCsv } from '../api';
import { useToast, StatCard, StatusPill, Spinner, EmptyState } from './ui';

const COLORS = ['#e879f9', '#d946ef', '#34d399', '#fbbf24', '#f87171', '#a78bfa'];
const TABS = ['Overview', 'Users', 'Visitor Approvals', 'Passes & Permissions', 'Equipment', 'Announcements', 'Emergencies', 'Locations', 'Audit Logs'];

function EquipmentRow({ item, onSave }) {
  const [qty, setQty] = useState(item.total_qty);
  const [location, setLocation] = useState(item.location || '');
  useEffect(() => { setQty(item.total_qty); setLocation(item.location || ''); }, [item.total_qty, item.location]);
  return (
    <tr className="border-b border-fuchsia-500/5">
      <td className="py-2 pr-3 text-slate-200">{item.name}<span className="block text-xs text-slate-500">{item.category || 'General'}</span></td>
      <td className="py-2 pr-3">{item.available_qty} / {item.total_qty}</td>
      <td className="py-2 pr-3"><input type="number" min={0} className="input !w-20 !py-1 text-sm" value={qty} onChange={(e) => setQty(e.target.value)} aria-label={`Total quantity for ${item.name}`} /></td>
      <td className="py-2 pr-3"><input className="input !w-40 !py-1 text-sm" value={location} onChange={(e) => setLocation(e.target.value)} aria-label={`Location for ${item.name}`} /></td>
      <td className="py-2 pr-3">
        <select className="input !w-auto !py-1 text-sm" value={item.status} onChange={(e) => onSave(item.id, { status: e.target.value })} aria-label={`Status for ${item.name}`}>
          {['available', 'maintenance', 'retired'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </td>
      <td className="py-2"><button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => onSave(item.id, { total_qty: Number(qty), location })}>Save</button></td>
    </tr>
  );
}

function LoanStatusPill({ status }) {
  const map = {
    borrowed: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    overdue: 'bg-red-500/15 text-red-300 border-red-500/40',
    returned: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };
  return <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold capitalize ${map[status] || map.borrowed}`}>{status}</span>;
}

export default function AdminPanel() {
  const toast = useToast();
  const [tab, setTab] = useState('Overview');
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [passes, setPasses] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [audit, setAudit] = useState([]);
  const [locations, setLocations] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [newUser, setNewUser] = useState({ name: '', email: '', phone: '', department: '', role: 'Student', password: '' });
  const [ann, setAnn] = useState({ title: '', body: '' });
  const [newLoc, setNewLoc] = useState({ name: '', type: 'building', description: '' });
  const [permEdit, setPermEdit] = useState(null);
  const [equipment, setEquipment] = useState([]);
  const [allLoans, setAllLoans] = useState([]);
  const [newEq, setNewEq] = useState({ name: '', category: '', total_qty: 1, location: '' });

  const load = async () => {
    try {
      const [s, u, r, p, e, a, l, eq, ln] = await Promise.all([
        api('/admin/stats'), api('/admin/users'), api('/admin/visitor-requests'),
        api('/admin/passes'), api('/admin/emergencies'), api('/admin/audit'), api('/admin/locations'),
        api('/equipment'), api('/equipment/loans'),
      ]);
      setStats(s); setUsers(u.users); setRequests(r.requests); setPasses(p.passes);
      setEmergencies(e.reports); setAudit(a.logs); setLocations(l.locations);
      setEquipment(eq.equipment); setAllLoans(ln.loans);
      loadAnalytics(from, to);
    } catch (err) { toast(err.message, 'error'); }
  };
  const loadAnalytics = async (f, t) => {
    try {
      const q = new URLSearchParams();
      if (f) q.set('from', f); if (t) q.set('to', t);
      setAnalytics(await api(`/admin/analytics?${q.toString()}`));
    } catch { /* stats still shown */ }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const act = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (err) { toast(err.message, 'error'); } };

  return (
    <div className="space-y-6">
      {!stats ? <Spinner label="Loading admin console…" /> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total users" value={stats.totalUsers} />
          <StatCard icon={GraduationCap} label="Students" value={stats.students} accent="#f0abfc" />
          <StatCard icon={Briefcase} label="Employees" value={stats.employees} accent="#a78bfa" />
          <StatCard icon={UserCheck} label="Active visitors" value={stats.activeVisitors} accent="#34d399" />
          <StatCard icon={Building} label="Campus occupancy" value={stats.occupancy} accent="#e879f9" />
          <StatCard icon={Clock3} label="Pending approvals" value={stats.pendingApprovals} accent="#fbbf24" />
          <StatCard icon={Siren} label="Open incidents" value={stats.openIncidents} accent="#f87171" />
          <StatCard icon={Users} label="Security officers" value={stats.securityOfficers} accent="#c084fc" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition ${tab === t ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white border-transparent' : 'text-slate-300 border-fuchsia-500/20 hover:border-fuchsia-400/50'}`}>{t}</button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="space-y-6">
          <div className="glass p-5 flex flex-wrap items-end gap-3">
            <div><label className="lbl" htmlFor="an-from">From</label><input id="an-from" type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><label className="lbl" htmlFor="an-to">To</label><input id="an-to" type="date" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <button className="btn-ghost" onClick={() => loadAnalytics(from, to)}>Apply Filter</button>
            <button className="btn-primary" onClick={() => downloadCsv(from || '2000-01-01', to || '2999-12-31').then(() => toast('Access report downloaded.')).catch((e) => toast(e.message, 'error'))}>
              <Download size={16} /> Export Access Report (CSV)
            </button>
          </div>
          {!analytics ? <Spinner /> : (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="glass p-5">
                <h3 className="font-bold text-white mb-3">Daily Entry / Exit Trends</h3>
                {analytics.daily.length === 0 ? <EmptyState title="No access data yet" /> : (
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={analytics.daily}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#4c1d95" />
                      <XAxis dataKey="day" stroke="#a78bfa" fontSize={11} />
                      <YAxis stroke="#a78bfa" fontSize={11} allowDecimals={false} />
                      <Tooltip contentStyle={{ background: '#2a0a45', border: '1px solid #701a75', color: '#ede9fe' }} />
                      <Legend />
                      <Line type="monotone" dataKey="entries" stroke="#34d399" strokeWidth={2} />
                      <Line type="monotone" dataKey="exits" stroke="#f0abfc" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="glass p-5">
                <h3 className="font-bold text-white mb-3">Weekly Visitor Statistics (last 4 weeks, by day)</h3>
                {analytics.weeklyVisitors.length === 0 ? <EmptyState title="No visitor data yet" /> : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={analytics.weeklyVisitors}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#4c1d95" />
                      <XAxis dataKey="day" stroke="#a78bfa" fontSize={11} />
                      <YAxis stroke="#a78bfa" fontSize={11} allowDecimals={false} />
                      <Tooltip contentStyle={{ background: '#2a0a45', border: '1px solid #701a75', color: '#ede9fe' }} />
                      <Legend />
                      <Bar dataKey="requests" fill="#d946ef" />
                      <Bar dataKey="approved" fill="#34d399" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
              {[
                ['User Role Distribution', analytics.roleDist],
                ['Visitor Approval Statistics', analytics.approvalStats],
                ['Emergency Incident Statistics', analytics.incidentStats],
              ].map(([title, data]) => (
                <div key={title} className="glass p-5">
                  <h3 className="font-bold text-white mb-3">{title}</h3>
                  {(!data || data.length === 0) ? <EmptyState title="No data yet" /> : (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={data} dataKey="value" nameKey="name" outerRadius={90} label>
                          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#2a0a45', border: '1px solid #701a75', color: '#ede9fe' }} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              ))}
              <div className="glass p-5 flex flex-col items-center justify-center">
                <p className="text-slate-400 text-sm uppercase tracking-wide">Recorded Campus Occupancy</p>
                <p className="text-6xl font-extrabold text-fuchsia-300 mt-2">{analytics.occupancy}</p>
                <p className="text-slate-500 text-sm mt-2 text-center">People whose last verified gate event is an entry.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'Users' && (
        <div className="space-y-6">
          <form className="glass p-5" onSubmit={(e) => { e.preventDefault(); act(() => api('/admin/users', { method: 'POST', body: newUser }), 'User created.').then(() => setNewUser({ name: '', email: '', phone: '', department: '', role: 'Student', password: '' })); }}>
            <h3 className="font-bold text-white flex items-center gap-2 mb-3"><Plus size={18} className="text-fuchsia-400" /> Add User (including Security Officer / Administrator provisioning)</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input className="input" placeholder="Full name" required value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
              <input className="input" placeholder="Email" type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
              <input className="input" placeholder="Phone" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
              <input className="input" placeholder="Department / Organization" value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} />
              <select className="input" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                {['Student', 'Employee', 'Visitor', 'Security Officer', 'Administrator'].map((r) => <option key={r}>{r}</option>)}
              </select>
              <input className="input" placeholder="Password (min 8 chars)" type="password" required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
            </div>
            <button className="btn-primary mt-4">Create User</button>
          </form>
          <div className="glass p-5 overflow-x-auto">
            <h3 className="font-bold text-white mb-3">All Users</h3>
            <table className="w-full text-sm min-w-[720px]">
              <thead><tr className="text-left text-slate-400 border-b border-fuchsia-500/10"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Department</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-fuchsia-500/5">
                    <td className="py-2 pr-3 text-slate-200">{u.name}</td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3">
                      <select className="input !w-auto !py-1 text-sm" value={u.role} onChange={(e) => act(() => api(`/admin/users/${u.id}`, { method: 'PUT', body: { role: e.target.value } }), 'Role updated.')} aria-label={`Role for ${u.name}`}>
                        {['Student', 'Employee', 'Visitor', 'Security Officer', 'Administrator'].map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="py-2 pr-3">{u.department || '—'}</td>
                    <td className="py-2 pr-3"><StatusPill status={u.status} /></td>
                    <td className="py-2">
                      <button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => act(() => api(`/admin/users/${u.id}`, { method: 'PUT', body: { status: u.status === 'active' ? 'inactive' : 'active' } }), u.status === 'active' ? 'Account deactivated.' : 'Account activated.')}>
                        {u.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'Visitor Approvals' && (
        <div className="glass p-5">
          <h3 className="font-bold text-white mb-3">Visitor Requests</h3>
          {requests.length === 0 ? <EmptyState title="No visitor requests" /> : (
            <ul className="space-y-2.5">
              {requests.map((v) => (
                <li key={v.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5 text-sm flex flex-wrap justify-between gap-3">
                  <div>
                    <span className="font-semibold text-slate-100">{v.visitor_name}</span>
                    <span className="text-slate-400"> · {v.purpose} · Visiting: {v.host} · {v.source}</span>
                    <span className="block text-xs text-slate-500">Expected: {new Date(v.arrival).toLocaleString()}{v.visitor_email ? ` · ${v.visitor_email}` : ''}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={v.status} />
                    {v.status === 'pending' && <>
                      <button className="btn-primary !py-1.5 !px-3 text-xs" onClick={() => act(() => api(`/admin/visitor-requests/${v.id}`, { method: 'PUT', body: { decision: 'approved' } }), 'Visitor approved — temporary QR pass issued.')}>Approve</button>
                      <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => act(() => api(`/admin/visitor-requests/${v.id}`, { method: 'PUT', body: { decision: 'rejected' } }), 'Visitor request rejected.')}>Reject</button>
                    </>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'Passes & Permissions' && (
        <div className="space-y-6">
          <div className="glass p-5 overflow-x-auto">
            <h3 className="font-bold text-white mb-3">QR Passes</h3>
            <table className="w-full text-sm min-w-[680px]">
              <thead><tr className="text-left text-slate-400 border-b border-fuchsia-500/10"><th className="py-2 pr-3">Holder</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Token</th><th className="py-2 pr-3">Expires</th><th className="py-2 pr-3">Status</th><th className="py-2">Action</th></tr></thead>
              <tbody>
                {passes.map((p) => (
                  <tr key={p.id} className="border-b border-fuchsia-500/5">
                    <td className="py-2 pr-3 text-slate-200">{p.user_name || p.visitor_name || '—'}</td>
                    <td className="py-2 pr-3 capitalize">{p.type}</td>
                    <td className="py-2 pr-3 font-mono text-xs">{p.token.slice(0, 18)}…</td>
                    <td className="py-2 pr-3">{p.expires_at ? new Date(p.expires_at).toLocaleString() : 'No expiry'}</td>
                    <td className="py-2 pr-3"><StatusPill status={p.status} /></td>
                    <td className="py-2">{p.status === 'active' && (
                      <button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => act(() => api(`/admin/passes/${p.id}/revoke`, { method: 'POST' }), 'Pass revoked.')}><Ban size={13} /> Revoke</button>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="glass p-5">
            <h3 className="font-bold text-white mb-3">Access Permissions</h3>
            <div className="flex flex-wrap gap-2 items-center">
              <select className="input !w-auto" value={permEdit?.userId || ''} onChange={async (e) => {
                const id = e.target.value; if (!id) { setPermEdit(null); return; }
                const u = users.find((x) => String(x.id) === id);
                // fetch current permission via a lightweight trick: use my/permission only for self — instead read from passes list is not available; use admin users + defaults
                setPermEdit({ userId: id, name: u?.name || '', canEnter: true, canExit: true, areas: 'Main Gate, Academic Blocks, Library' });
              }} aria-label="Select user for permissions">
                <option value="">Select a user…</option>
                {users.filter((u) => ['Student', 'Employee'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </select>
            </div>
            {permEdit && (
              <form className="mt-4 grid sm:grid-cols-3 gap-3 items-end" onSubmit={(e) => { e.preventDefault(); act(() => api(`/admin/permissions/${permEdit.userId}`, { method: 'PUT', body: { canEnter: permEdit.canEnter, canExit: permEdit.canExit, areas: permEdit.areas } }), 'Permissions updated.'); }}>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={permEdit.canEnter} onChange={(e) => setPermEdit({ ...permEdit, canEnter: e.target.checked })} /> Can enter campus</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={permEdit.canExit} onChange={(e) => setPermEdit({ ...permEdit, canExit: e.target.checked })} /> Can exit campus</label>
                <div><label className="lbl">Allowed areas</label><input className="input" value={permEdit.areas} onChange={(e) => setPermEdit({ ...permEdit, areas: e.target.value })} /></div>
                <button className="btn-primary">Save Permissions for {permEdit.name}</button>
              </form>
            )}
            <p className="text-xs text-slate-500 mt-3">New accounts start with entry and exit enabled for the main campus areas. Changes take effect on the next gate scan.</p>
          </div>
        </div>
      )}

      {tab === 'Equipment' && (
        <div className="space-y-6">
          <form className="glass p-5" onSubmit={(e) => { e.preventDefault(); act(() => api('/equipment', { method: 'POST', body: { ...newEq, total_qty: Number(newEq.total_qty) } }), 'Equipment added.').then(() => setNewEq({ name: '', category: '', total_qty: 1, location: '' })); }}>
            <h3 className="font-bold text-white flex items-center gap-2 mb-1"><Package size={18} className="text-fuchsia-400" /> Equipment Management</h3>
            <p className="text-sm text-slate-400 mb-3">Add items students and staff can borrow, adjust quantities, or mark items under maintenance / retired so they can't be borrowed.</p>
            <div className="grid sm:grid-cols-4 gap-3">
              <input className="input" placeholder="Item name (e.g. HD Projector)" required value={newEq.name} onChange={(e) => setNewEq({ ...newEq, name: e.target.value })} />
              <input className="input" placeholder="Category (e.g. AV Equipment)" value={newEq.category} onChange={(e) => setNewEq({ ...newEq, category: e.target.value })} />
              <input className="input" type="number" min={0} placeholder="Total quantity" required value={newEq.total_qty} onChange={(e) => setNewEq({ ...newEq, total_qty: e.target.value })} />
              <input className="input" placeholder="Location (e.g. IT Store Room)" value={newEq.location} onChange={(e) => setNewEq({ ...newEq, location: e.target.value })} />
            </div>
            <button className="btn-primary mt-4"><Plus size={16} /> Add Item</button>
          </form>

          <div className="glass p-5 overflow-x-auto">
            <h3 className="font-bold text-white mb-3">All Equipment</h3>
            {equipment.length === 0 ? <EmptyState title="No equipment yet" text="Add the first item using the form above." /> : (
              <table className="w-full text-sm min-w-[760px]">
                <thead><tr className="text-left text-slate-400 border-b border-fuchsia-500/10"><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Available / Total</th><th className="py-2 pr-3">Total Qty</th><th className="py-2 pr-3">Location</th><th className="py-2 pr-3">Status</th><th className="py-2">Action</th></tr></thead>
                <tbody>
                  {equipment.map((item) => (
                    <EquipmentRow key={item.id} item={item} onSave={(id, body) => act(() => api(`/equipment/${id}`, { method: 'PUT', body }), 'Equipment updated.')} />
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="glass p-5 overflow-x-auto">
            <h3 className="font-bold text-white flex items-center gap-2 mb-1"><ClipboardList size={18} className="text-fuchsia-400" /> Checkout History</h3>
            <p className="text-sm text-slate-400 mb-3">Every borrow and return across campus — who has what, when it's due, and what came back late.</p>
            {allLoans.length === 0 ? <EmptyState title="No checkouts yet" text="Borrowed items will appear here as a digital checkout history." /> : (
              <table className="w-full text-sm min-w-[820px]">
                <thead><tr className="text-left text-slate-400 border-b border-fuchsia-500/10"><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Borrower</th><th className="py-2 pr-3">Qty</th><th className="py-2 pr-3">Purpose</th><th className="py-2 pr-3">Borrowed</th><th className="py-2 pr-3">Due</th><th className="py-2 pr-3">Returned</th><th className="py-2">Status</th></tr></thead>
                <tbody>
                  {allLoans.map((l) => (
                    <tr key={l.id} className="border-b border-fuchsia-500/5">
                      <td className="py-2 pr-3 text-slate-200">{l.equipment_name}</td>
                      <td className="py-2 pr-3">{l.user_name}<span className="block text-xs text-slate-500">{l.user_role}</span></td>
                      <td className="py-2 pr-3">{l.qty}</td>
                      <td className="py-2 pr-3 text-slate-400">{l.purpose || '—'}</td>
                      <td className="py-2 pr-3 text-slate-400">{new Date(l.borrowed_at.replace(' ', 'T') + 'Z').toLocaleString()}</td>
                      <td className="py-2 pr-3 text-slate-400">{l.due_at ? new Date(l.due_at).toLocaleString() : '—'}</td>
                      <td className="py-2 pr-3 text-slate-400">{l.returned_at ? new Date(l.returned_at.replace(' ', 'T') + 'Z').toLocaleString() : '—'}</td>
                      <td className="py-2"><LoanStatusPill status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'Announcements' && (
        <form className="glass p-5" onSubmit={(e) => { e.preventDefault(); act(() => api('/admin/announcements', { method: 'POST', body: ann }), 'Announcement published.').then(() => setAnn({ title: '', body: '' })); }}>
          <h3 className="font-bold text-white flex items-center gap-2 mb-3"><Megaphone size={18} className="text-fuchsia-400" /> Publish Campus Announcement</h3>
          <div className="grid gap-3">
            <input className="input" placeholder="Announcement title" required value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} />
            <textarea className="input" rows={3} placeholder="Announcement details…" required value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} />
          </div>
          <button className="btn-primary mt-4">Publish</button>
        </form>
      )}

      {tab === 'Emergencies' && (
        <div className="glass p-5">
          <h3 className="font-bold text-white mb-3">Emergency Reports</h3>
          {emergencies.length === 0 ? <EmptyState title="No emergency reports" /> : (
            <ul className="space-y-2.5">
              {emergencies.map((r) => (
                <li key={r.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5 text-sm flex flex-wrap justify-between gap-3">
                  <div><span className="font-semibold text-slate-100">{r.category}</span><span className="text-slate-400"> — {r.description}</span>
                    <span className="block text-xs text-slate-500">{r.location || 'Location not given'} · {r.reporter_name} · Priority: {r.priority} · {new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span></div>
                  <StatusPill status={r.status} />
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-500 mt-3">Status updates are managed from the Security Officer dashboard.</p>
        </div>
      )}

      {tab === 'Locations' && (
        <div className="space-y-6">
          <form className="glass p-5" onSubmit={(e) => { e.preventDefault(); act(() => api('/admin/locations', { method: 'POST', body: newLoc }), 'Location added.').then(() => setNewLoc({ name: '', type: 'building', description: '' })); }}>
            <h3 className="font-bold text-white flex items-center gap-2 mb-3"><MapPin size={18} className="text-fuchsia-400" /> Add Campus Location</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input className="input" placeholder="Name" required value={newLoc.name} onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })} />
              <select className="input" value={newLoc.type} onChange={(e) => setNewLoc({ ...newLoc, type: e.target.value })}>
                {['entrance', 'building', 'office', 'parking', 'assembly', 'other'].map((t) => <option key={t}>{t}</option>)}
              </select>
              <input className="input" placeholder="Description" value={newLoc.description} onChange={(e) => setNewLoc({ ...newLoc, description: e.target.value })} />
            </div>
            <button className="btn-primary mt-4">Add Location</button>
          </form>
          <div className="glass p-5">
            <h3 className="font-bold text-white mb-3">Configured Locations</h3>
            <ul className="space-y-2 text-sm">
              {locations.map((l) => <li key={l.id} className="flex gap-2"><MapPin size={15} className="text-fuchsia-400 mt-0.5" /><span><b className="text-slate-200">{l.name}</b> <span className="text-slate-500">({l.type})</span>{l.description ? ` — ${l.description}` : ''}</span></li>)}
            </ul>
          </div>
        </div>
      )}

      {tab === 'Audit Logs' && (
        <div className="glass p-5">
          <h3 className="font-bold text-white flex items-center gap-2 mb-3"><ScrollText size={18} className="text-fuchsia-400" /> Audit Logs</h3>
          {audit.length === 0 ? <EmptyState title="No audit entries yet" /> : (
            <ul className="space-y-1.5 text-sm max-h-[480px] overflow-auto pr-1">
              {audit.map((a) => (
                <li key={a.id} className="flex flex-wrap gap-x-3 text-slate-400 border-b border-fuchsia-500/5 pb-1.5">
                  <span className="font-semibold text-slate-200">{a.action}</span>
                  <span>{a.details}</span>
                  <span className="text-slate-500 ml-auto">{new Date(a.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
