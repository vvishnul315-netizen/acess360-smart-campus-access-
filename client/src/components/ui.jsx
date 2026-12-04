import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle, Info } from 'lucide-react';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[min(92vw,360px)]">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in glass px-4 py-3 flex items-start gap-2 text-sm"
            style={{ borderColor: t.type === 'error' ? 'rgba(248,113,113,.5)' : 'rgba(52,211,153,.4)' }}>
            {t.type === 'error' ? <XCircle className="text-red-400 shrink-0" size={18} />
              : t.type === 'info' ? <Info className="text-pink-400 shrink-0" size={18} />
              : <CheckCircle2 className="text-emerald-400 shrink-0" size={18} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="flex items-center gap-3 text-pink-300 py-8 justify-center"><span className="spinner" /> {label}</div>;
}

export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="text-center py-10 text-slate-400">
      {Icon && <Icon className="mx-auto mb-3 text-fuchsia-500/60" size={40} />}
      <p className="font-semibold text-slate-300">{title}</p>
      {text && <p className="text-sm mt-1">{text}</p>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, accent = '#e879f9' }) {
  return (
    <div className="glass glass-hover p-5 flex items-center gap-4">
      <div className="p-3 rounded-xl" style={{ background: `${accent}22`, color: accent }}>
        <Icon size={24} />
      </div>
      <div>
        <div className="text-2xl font-bold text-white leading-none">{value}</div>
        <div className="text-xs text-slate-400 mt-1 uppercase tracking-wide">{label}</div>
      </div>
    </div>
  );
}

export function StatusPill({ status }) {
  const map = {
    active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    pending: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    expired: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    open: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    'in-progress': 'bg-fuchsia-500/15 text-pink-300 border-fuchsia-500/40',
    rejected: 'bg-red-500/15 text-red-300 border-red-500/40',
    denied: 'bg-red-500/15 text-red-300 border-red-500/40',
    revoked: 'bg-red-500/15 text-red-300 border-red-500/40',
    inactive: 'bg-slate-500/15 text-slate-300 border-slate-500/40',
    resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };
  return <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold capitalize ${map[status] || map.inactive}`}>{status}</span>;
}
