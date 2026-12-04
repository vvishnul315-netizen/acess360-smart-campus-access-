import React, { useEffect, useState } from 'react';
import { MapPin, Navigation, ExternalLink, AlertTriangle, Send } from 'lucide-react';
import { api, MAP_EMBED, MAP_OPEN, MAP_DIRECTIONS } from '../api';
import { useToast, EmptyState } from './ui';

export function CampusMap() {
  const [locations, setLocations] = useState([]);
  useEffect(() => { api('/locations').then((d) => setLocations(d.locations)).catch(() => {}); }, []);
  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-1"><MapPin className="text-fuchsia-400" size={19} /> SVCE Campus Map</h3>
      <p className="text-sm text-slate-400 mb-4">Sri Venkateswara College of Engineering, Sriperumbudur, Tamil Nadu.</p>
      <div className="rounded-xl overflow-hidden border border-fuchsia-500/20">
        <iframe title="SVCE Campus Map" src={MAP_EMBED} className="w-full h-64" style={{ border: 0 }} loading="lazy" />
      </div>
      <div className="flex flex-wrap gap-3 mt-4">
        <a className="btn-primary !py-2 !px-4 text-sm" href={MAP_OPEN} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open in Google Maps</a>
        <a className="btn-ghost !py-2 !px-4 text-sm" href={MAP_DIRECTIONS} target="_blank" rel="noreferrer"><Navigation size={16} /> Get Directions</a>
      </div>
      {locations.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-2 mt-5">
          {locations.map((l) => (
            <div key={l.id} className="flex items-start gap-2 text-sm bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg px-3 py-2">
              <MapPin size={15} className="text-fuchsia-400 mt-0.5 shrink-0" />
              <span><span className="text-slate-200 font-medium">{l.name}</span>
                {l.description && <span className="block text-slate-500 text-xs">{l.description}</span>}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmergencyForm({ onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ category: 'Security Incident', description: '', location: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await api('/emergency', { method: 'POST', body: form });
      toast(d.message);
      setForm({ category: 'Security Incident', description: '', location: '', priority: 'medium' });
      onDone && onDone();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white flex items-center gap-2 mb-1"><AlertTriangle className="text-amber-400" size={19} /> Report an Emergency / Incident</h3>
      <p className="text-xs text-amber-300/80 mb-4 flex items-start gap-1.5">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        Access360 is a campus reporting system — it is NOT a replacement for emergency services. In immediate danger, call campus security or 112 first.
      </p>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="lbl" htmlFor="em-cat">Category</label>
          <select id="em-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {['Security Incident', 'Medical Emergency', 'Suspicious Activity', 'Lost Belongings', 'Other'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="em-pri">Priority</label>
          <select id="em-pri" className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {['low', 'medium', 'high', 'critical'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="em-loc">Location</label>
          <input id="em-loc" className="input" placeholder="e.g. Near Library Block" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </div>
        <div>
          <label className="lbl" htmlFor="em-desc">Description</label>
          <input id="em-desc" className="input" placeholder="What happened?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        </div>
        <div className="sm:col-span-2">
          <button className="btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : <Send size={16} />} Submit Report</button>
        </div>
      </form>
    </div>
  );
}

export function Announcements() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { api('/announcements').then((d) => { setItems(d.announcements); setLoaded(true); }).catch(() => setLoaded(true)); }, []);
  if (!loaded) return null;
  return (
    <div className="glass p-5">
      <h3 className="font-bold text-white mb-3">Campus Announcements</h3>
      {items.length === 0
        ? <EmptyState title="No announcements yet" text="Announcements published by the administration will appear here." />
        : <ul className="space-y-3">{items.map((a) => (
          <li key={a.id} className="border-l-2 border-fuchsia-400/60 pl-3">
            <p className="font-semibold text-slate-100">{a.title}</p>
            <p className="text-sm text-slate-400">{a.body}</p>
            <p className="text-xs text-slate-500 mt-0.5">{new Date(a.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</p>
          </li>))}</ul>}
    </div>
  );
}
