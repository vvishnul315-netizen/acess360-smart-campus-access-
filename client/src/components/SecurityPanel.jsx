import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ScanLine, Keyboard, CheckCircle2, XCircle, AlertTriangle, Users, LogIn, LogOut, Siren, Search, Camera, CameraOff,
} from 'lucide-react';
import { api } from '../api';
import { useToast, StatCard, StatusPill, Spinner, EmptyState } from './ui';

const VERDICT_STYLE = {
  green: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300',
  red: 'border-red-500/60 bg-red-500/10 text-red-300',
  amber: 'border-amber-500/60 bg-amber-500/10 text-amber-300',
};

export default function SecurityPanel() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [query, setQuery] = useState('');
  const [manual, setManual] = useState('');
  const [result, setResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);

  const load = async (q = query) => {
    try {
      const [s, a, e, v] = await Promise.all([
        api('/security/stats'),
        api(`/security/activity${q ? `?q=${encodeURIComponent(q)}` : ''}`),
        api('/security/emergencies'),
        api('/security/visitor-requests'),
      ]);
      setStats(s); setActivity(a.activity); setEmergencies(e.reports); setVisitors(v.requests);
    } catch (err) { toast(err.message, 'error'); }
  };
  useEffect(() => { load(''); /* eslint-disable-next-line */ }, []);

  const verify = async (token) => {
    if (!token || verifying) return;
    setVerifying(true);
    try {
      const d = await api('/security/verify', { method: 'POST', body: { token: token.trim(), gate: 'Main Gate' } });
      setResult(d);
      toast(d.message, d.ok ? 'success' : 'error');
      load('');
    } catch (err) { toast(err.message, 'error'); } finally { setVerifying(false); }
  };

  const startScanner = async () => {
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decoded) => {
          await stopScanner();
          verify(decoded);
        },
        () => {}
      );
      setScanning(true);
    } catch {
      toast('Camera unavailable. Use manual verification below.', 'error');
    }
  };
  const stopScanner = async () => {
    try { if (scannerRef.current) { await scannerRef.current.stop(); scannerRef.current.clear(); } } catch { /* already stopped */ }
    scannerRef.current = null;
    setScanning(false);
  };
  useEffect(() => () => { if (scannerRef.current) { scannerRef.current.stop().catch(() => {}); } }, []);

  const setEmergencyStatus = async (id, status) => {
    try { await api(`/security/emergencies/${id}`, { method: 'PUT', body: { status } }); toast('Incident status updated.'); load(''); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-6">
      {!stats ? <Spinner label="Loading security console…" /> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={LogIn} label="Entries today" value={stats.entries} accent="#34d399" />
          <StatCard icon={LogOut} label="Exits today" value={stats.exits} accent="#f0abfc" />
          <StatCard icon={Users} label="Current occupancy" value={stats.occupancy} accent="#e879f9" />
          <StatCard icon={Siren} label="Open emergencies" value={stats.openEmergencies} accent="#fbbf24" />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass p-5">
          <h3 className="font-bold text-white flex items-center gap-2 mb-3"><ScanLine className="text-fuchsia-400" size={19} /> QR Pass Scanner</h3>
          <div id="qr-reader" className="rounded-xl overflow-hidden bg-black/30 min-h-[120px] flex items-center justify-center text-slate-500 text-sm">
            {!scanning && <span className="py-8">Camera preview will appear here</span>}
          </div>
          <div className="flex gap-3 mt-4">
            {!scanning
              ? <button className="btn-primary flex-1" onClick={startScanner}><Camera size={17} /> Start Camera Scanner</button>
              : <button className="btn-ghost flex-1" onClick={stopScanner}><CameraOff size={17} /> Stop Scanner</button>}
          </div>
          <div className="border-t border-fuchsia-500/10 mt-5 pt-4">
            <label className="lbl" htmlFor="manual-token"><span className="flex items-center gap-1.5"><Keyboard size={14} /> Manual verification (if camera is unavailable)</span></label>
            <div className="flex gap-2">
              <input id="manual-token" className="input" placeholder="Paste or type the pass token" value={manual} onChange={(e) => setManual(e.target.value)} />
              <button className="btn-primary shrink-0" disabled={verifying || !manual.trim()} onClick={() => verify(manual)}>
                {verifying ? <span className="spinner" /> : 'Verify'}
              </button>
            </div>
          </div>
          {result && (
            <div className={`mt-4 rounded-xl border p-4 flex items-start gap-3 ${VERDICT_STYLE[result.color] || VERDICT_STYLE.red}`}>
              {result.color === 'green' ? <CheckCircle2 size={26} /> : result.color === 'amber' ? <AlertTriangle size={26} /> : <XCircle size={26} />}
              <div>
                <p className="font-bold capitalize">{result.verdict}{result.event ? ` — ${result.event}` : ''}</p>
                <p className="text-sm opacity-90">{result.message}</p>
                {result.holder && <p className="text-sm mt-0.5">Holder: {result.holder}</p>}
              </div>
            </div>
          )}
          <p className="text-xs text-slate-500 mt-3">Verification always happens on the Access360 server — account status, permissions and pass expiry are checked before entry or exit is recorded.</p>
        </div>

        <div className="glass p-5">
          <h3 className="font-bold text-white mb-3">Visitor Verification</h3>
          {visitors.length === 0 ? <EmptyState title="No visitor requests" text="Visitor applications and invitations will appear here." /> : (
            <ul className="space-y-2.5 max-h-[430px] overflow-auto pr-1">
              {visitors.map((v) => (
                <li key={v.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">{v.visitor_name}</span>
                    <StatusPill status={v.status} />
                  </div>
                  <p className="text-slate-400">{v.purpose} · Visiting: {v.host}</p>
                  <p className="text-slate-500 text-xs">Expected: {new Date(v.arrival).toLocaleString()}{v.pass_expires_at && v.status === 'approved' ? ` · Pass expires: ${new Date(v.pass_expires_at).toLocaleString()}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="glass p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h3 className="font-bold text-white">Recent Access Activity</h3>
          <div className="flex gap-2">
            <input className="input !w-56" placeholder="Search holder, gate, reason…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="btn-ghost !py-2" onClick={() => load()}><Search size={16} /> Search</button>
          </div>
        </div>
        {activity.length === 0 ? <EmptyState title="No activity found" text="Gate scans will appear here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead><tr className="text-left text-slate-400 border-b border-fuchsia-500/10">
                <th className="py-2 pr-3">Holder</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Result</th><th className="py-2 pr-3">Gate</th><th className="py-2 pr-3">Reason</th><th className="py-2">Time</th>
              </tr></thead>
              <tbody>
                {activity.map((a) => (
                  <tr key={a.id} className="border-b border-fuchsia-500/5">
                    <td className="py-2 pr-3 text-slate-200">{a.holder_name || 'Unknown'}</td>
                    <td className="py-2 pr-3 capitalize">{a.event}</td>
                    <td className="py-2 pr-3"><StatusPill status={a.result} /></td>
                    <td className="py-2 pr-3">{a.gate}</td>
                    <td className="py-2 pr-3 text-slate-400">{a.reason || '—'}</td>
                    <td className="py-2 text-slate-400">{new Date(a.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="glass p-5">
        <h3 className="font-bold text-white flex items-center gap-2 mb-3"><Siren className="text-amber-400" size={19} /> Emergency Alerts</h3>
        {emergencies.length === 0 ? <EmptyState title="No emergency reports" text="Reported incidents will appear here." /> : (
          <ul className="space-y-2.5">
            {emergencies.map((r) => (
              <li key={r.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5 text-sm flex flex-wrap items-center gap-3 justify-between">
                <div>
                  <span className="font-semibold text-slate-100">{r.category}</span>
                  <span className="text-slate-400"> — {r.description}</span>
                  <span className="block text-xs text-slate-500">{r.location || 'Location not given'} · {r.reporter_name} · Priority: {r.priority} · {new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={r.status} />
                  <select className="input !w-auto !py-1.5 text-sm" value={r.status} onChange={(e) => setEmergencyStatus(r.id, e.target.value)} aria-label="Update incident status">
                    <option value="open">open</option><option value="in-progress">in-progress</option><option value="resolved">resolved</option>
                  </select>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
