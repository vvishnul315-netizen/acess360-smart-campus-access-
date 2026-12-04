import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, LogIn } from 'lucide-react';
import { api, setSession } from '../api';
import { useToast } from '../components/ui';

export default function Login() {
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await api('/auth/login', { method: 'POST', body: form });
      setSession(d.token, d.user);
      toast(`Welcome back, ${d.user.name}!`);
      navigate('/dashboard');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ background: 'radial-gradient(900px 480px at 80% -10%, rgba(217, 70, 239,.3), transparent 60%), #0d0616' }}>
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 mb-6">
          <span className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 text-white"><ShieldCheck size={22} /></span>
          <span className="font-extrabold text-white text-xl">Access<span className="text-fuchsia-400">360</span></span>
        </Link>
        <form onSubmit={submit} className="glass p-7 anim-fade-up">
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="text-sm text-slate-400 mt-1 mb-6">Login to your Access360 dashboard. Sessions expire automatically for your safety.</p>
          <div className="space-y-4">
            <div>
              <label className="lbl" htmlFor="li-email">Email address</label>
              <input id="li-email" type="email" required className="input" placeholder="you@example.com"
                value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="lbl" htmlFor="li-pass">Password</label>
              <input id="li-pass" type="password" required className="input" placeholder="Your password"
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>
          <button className="btn-primary w-full mt-6" disabled={busy}>
            {busy ? <span className="spinner" /> : <LogIn size={17} />} Login
          </button>
          <p className="text-sm text-slate-400 text-center mt-5">
            New to Access360? <Link to="/register" className="text-fuchsia-300 font-semibold hover:underline">Create an account</Link>
          </p>
          <p className="text-xs text-slate-500 text-center mt-3">Demo accounts: see <span className="text-slate-300">server/.demo-credentials.txt</span> on the machine running the server.</p>
        </form>
      </div>
    </div>
  );
}
