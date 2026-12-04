import React, { useEffect, useState } from 'react';
import { ShieldAlert, Check, BellRing } from 'lucide-react';
import { api } from '../api';
import { useToast, Spinner, EmptyState } from './ui';

const SEVERITY_STYLE = {
  high: 'bg-red-500/15 text-red-300 border-red-500/40',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  low: 'bg-slate-500/15 text-slate-300 border-slate-500/40',
};

const TYPE_LABEL = {
  unauthorized_attempt: 'Unauthorized attempt',
  expired_pass: 'Expired pass',
  duplicate_scan: 'Duplicate scan',
  emergency: 'Emergency',
};

export default function AlertsPanel({ onCountChange }) {
  const toast = useToast();
  const [alerts, setAlerts] = useState(null);
  const [unack, setUnack] = useState(0);

  const load = async () => {
    try {
      const d = await api('/admin/alerts');
      setAlerts(d.alerts);
      setUnack(d.unacknowledged);
      onCountChange && onCountChange(d.unacknowledged);
    } catch { setAlerts([]); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const ack = async (id) => {
    try {
      await api(`/admin/alerts/${id}/ack`, { method: 'POST' });
      toast('Alert acknowledged.');
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-1">
        <ShieldAlert className="text-red-400" size={19} /> Security Alerts
        {unack > 0 && <span className="ml-1 inline-block px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold">{unack} new</span>}
      </h3>
      <p className="text-sm text-slate-400 mb-4">Automatic alerts for rejected gate scans and emergency reports. Acknowledge an alert once your team has reviewed it.</p>
      {!alerts ? <Spinner label="Loading alerts…" /> : alerts.length === 0 ? (
        <EmptyState icon={BellRing} title="No alerts yet" text="Rejected scans and emergency reports will raise alerts here." />
      ) : (
        <ul className="space-y-2.5 text-sm max-h-[420px] overflow-auto pr-1">
          {alerts.map((a) => (
            <li key={a.id} className={`rounded-lg px-3 py-2.5 flex flex-wrap items-start justify-between gap-3 border ${a.acknowledged ? 'bg-fuchsia-500/5 border-fuchsia-500/10 opacity-70' : 'bg-red-500/5 border-red-500/20'}`}>
              <div className="min-w-0">
                <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold capitalize mr-2 ${SEVERITY_STYLE[a.severity] || SEVERITY_STYLE.low}`}>{a.severity}</span>
                <span className="font-semibold text-slate-100">{TYPE_LABEL[a.type] || a.type}</span>
                <span className="block text-slate-400 mt-1">{a.message}</span>
                <span className="block text-xs text-slate-500 mt-0.5">{new Date(a.created_at.replace(' ', 'T') + 'Z').toLocaleString()}{a.acknowledged ? ' · Acknowledged' : ''}</span>
              </div>
              {!a.acknowledged && (
                <button className="btn-ghost !py-1.5 !px-3 text-xs shrink-0" onClick={() => ack(a.id)}><Check size={13} /> Acknowledge</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
