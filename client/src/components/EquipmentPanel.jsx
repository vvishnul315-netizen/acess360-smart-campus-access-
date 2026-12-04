import React, { useEffect, useState } from 'react';
import { Package, RotateCcw, Clock3, CheckCircle2, Info } from 'lucide-react';
import { api } from '../api';
import { useToast, Spinner, EmptyState } from './ui';

const fmtSql = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString() : '—');
const fmtIso = (s) => (s ? new Date(s).toLocaleString() : '—');

function AvailabilityBadge({ item }) {
  if (item.status === 'maintenance') return <span className="inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-red-500/15 text-red-300 border-red-500/40">Under maintenance</span>;
  if (item.status === 'retired') return <span className="inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-slate-500/15 text-slate-300 border-slate-500/40">Retired</span>;
  if (item.available_qty <= 0) return <span className="inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-red-500/15 text-red-300 border-red-500/40">None available</span>;
  if (item.available_qty <= 2) return <span className="inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-amber-500/15 text-amber-300 border-amber-500/40">Only {item.available_qty} left</span>;
  return <span className="inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-emerald-500/15 text-emerald-300 border-emerald-500/40">{item.available_qty} available</span>;
}

function LoanPill({ status }) {
  const map = {
    borrowed: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    overdue: 'bg-red-500/15 text-red-300 border-red-500/40',
    returned: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };
  return <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold capitalize ${map[status] || map.borrowed}`}>{status}</span>;
}

function BorrowControls({ item, onBorrowed }) {
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [purpose, setPurpose] = useState('');
  const [busy, setBusy] = useState(false);
  const unavailable = item.status !== 'available' || item.available_qty <= 0;

  const borrow = async () => {
    setBusy(true);
    try {
      const d = await api(`/equipment/${item.id}/borrow`, { method: 'POST', body: { qty: Number(qty) || 1, purpose, dueHours: 24 } });
      toast(d.message);
      setPurpose('');
      setQty(1);
      onBorrowed();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-wrap items-end gap-2 mt-3">
      <div>
        <label className="lbl" htmlFor={`eq-qty-${item.id}`}>Qty</label>
        <input id={`eq-qty-${item.id}`} type="number" min={1} max={Math.max(item.available_qty, 1)} className="input !w-20 !py-1.5" value={qty}
          onChange={(e) => setQty(e.target.value)} disabled={unavailable} />
      </div>
      <div className="flex-1 min-w-[140px]">
        <label className="lbl" htmlFor={`eq-purpose-${item.id}`}>Purpose (optional)</label>
        <input id={`eq-purpose-${item.id}`} className="input !py-1.5" placeholder="e.g. Class presentation" value={purpose}
          onChange={(e) => setPurpose(e.target.value)} disabled={unavailable} />
      </div>
      <button className="btn-primary !py-2 !px-4 text-sm" onClick={borrow} disabled={busy || unavailable}>
        {busy ? <span className="spinner" /> : 'Borrow'}
      </button>
    </div>
  );
}

export default function EquipmentPanel() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [loans, setLoans] = useState([]);

  const load = async () => {
    try {
      const [e, l] = await Promise.all([api('/equipment'), api('/equipment/my-loans')]);
      setItems(e.equipment);
      setLoans(l.loans);
    } catch (err) { toast(err.message, 'error'); setItems([]); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const returnLoan = async (id) => {
    try {
      const d = await api(`/equipment/loans/${id}/return`, { method: 'POST' });
      toast(d.message);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const activeLoans = loans.filter((l) => l.status !== 'returned');
  const pastLoans = loans.filter((l) => l.status === 'returned');

  return (
    <div className="space-y-6">
      <div className="glass p-5">
        <h3 className="font-bold text-white flex items-center gap-2 mb-1"><Package className="text-fuchsia-400" size={19} /> Campus Equipment</h3>
        <p className="text-sm text-slate-400 mb-4">Borrow projectors, cameras, laptops and more for classes and events. Standard loan period is 24 hours — please return items on time so others can use them.</p>
        {!items ? <Spinner label="Loading equipment…" /> : items.length === 0 ? (
          <EmptyState icon={Package} title="No equipment listed yet" text="Equipment added by the administrator will appear here." />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {items.map((item) => (
              <div key={item.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-xl px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-100">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.category || 'General'} · {item.location || 'Store room'} · Total: {item.total_qty}</p>
                  </div>
                  <AvailabilityBadge item={item} />
                </div>
                <BorrowControls item={item} onBorrowed={load} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass p-5">
        <h3 className="font-bold text-white flex items-center gap-2 mb-1"><Clock3 className="text-fuchsia-400" size={19} /> My Borrowings</h3>
        <p className="text-sm text-slate-400 mb-4">Items you currently have out, and your past returns. Tap <b className="text-slate-200">Return</b> when you hand an item back at the store.</p>
        {loans.length === 0 ? (
          <EmptyState icon={Package} title="You haven't borrowed anything yet" text="Pick an available item above and tap Borrow — it will show up here with its due date." />
        ) : (
          <ul className="space-y-2.5 text-sm">
            {[...activeLoans, ...pastLoans].map((l) => (
              <li key={l.id} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-slate-100">{l.equipment_name}</span>
                  <span className="text-slate-400"> × {l.qty}{l.purpose ? ` · ${l.purpose}` : ''}</span>
                  <span className="block text-xs text-slate-500">
                    Borrowed: {fmtSql(l.borrowed_at)} · Due: {fmtIso(l.due_at)}
                    {l.returned_at ? ` · Returned: ${fmtSql(l.returned_at)}` : ''}
                  </span>
                  {l.status === 'overdue' && <span className="block text-xs text-red-300 mt-0.5">This item is overdue — please return it as soon as possible.</span>}
                </div>
                <div className="flex items-center gap-2">
                  <LoanPill status={l.status} />
                  {l.status !== 'returned' && (
                    <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => returnLoan(l.id)}><RotateCcw size={13} /> Return</button>
                  )}
                  {l.status === 'returned' && <CheckCircle2 size={16} className="text-emerald-400" />}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500 mt-3 flex items-start gap-1.5"><Info size={13} className="mt-0.5 shrink-0" /> Need an item for longer than 24 hours? Borrow it again after returning, or ask the administrator at the store counter.</p>
      </div>
    </div>
  );
}
