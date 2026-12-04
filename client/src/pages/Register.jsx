import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, UserPlus, Info } from 'lucide-react';
import { api, setSession } from '../api';
import { useToast } from '../components/ui';

export default function Register() {
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', department: '', role: 'Student', password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) { toast('Passwords do not match.', 'error'); return; }
    if (form.password.length < 8) { toast('Password must be at least 8 characters.', 'error'); return; }
    setBusy(true);
    try {
      const d = await api('/auth/register', { method: 'POST', body: form });
      setSession(d.token, d.user);
      toast('Registration successful. Welcome to Access360!');
      navigate('/dashboard');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ background: 'radial-gradient(900px 480px at 80% -10%, rgba(217, 70, 239,.3), transparent 60%), #0d0616' }}>
      <div className="w-full max-w-lg">
        <Link to="/" className="flex items-center justify-center gap-2 mb-6">
          <span className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 text-white"><ShieldCheck size={22} /></span>
          <span className="font-extrabold text-white text-xl">Access<span className="text-fuchsia-400">360</span></span>
        </Link>
        <form onSubmit={submit} className="glass p-7 anim-fade-up">
          <h1 className="text-2xl font-bold text-white">Create your account</h1>
          <p className="text-sm text-slate-400 mt-1 mb-5">Register as a student, employee or visitor to get campus access.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="lbl" htmlFor="rg-name">Full name</label>
              <input id="rg-name" required className="input" placeholder="Your full name" value={form.name} onChange={set('name')} />
            </div>
            <div>
              <label className="lbl" htmlFor="rg-email">Email address</label>
              <input id="rg-email" type="email" required className="input" placeholder="you@example.com" value={form.email} onChange={set('email')} />
            </div>
            <div>
              <label className="lbl" htmlFor="rg-phone">Phone number</label>
              <input id="rg-phone" className="input" placeholder="9876543210" value={form.phone} onChange={set('phone')} />
            </div>
            <div>
              <label className="lbl" htmlFor="rg-dept">Department / Organization</label>
              <input id="rg-dept" className="input" placeholder="e.g. Computer Science and Engineering" value={form.department} onChange={set('department')} />
            </div>
            <div>
              <label className="lbl" htmlFor="rg-role">Account role</label>
              <select id="rg-role" className="input" value={form.role} onChange={set('role')}>
                <option>Student</option>
                <option>Employee</option>
                <option>Visitor</option>
              </select>
            </div>
            <div>
              <label className="lbl" htmlFor="rg-pass">Password</label>
              <input id="rg-pass" type="password" required className="input" placeholder="At least 8 characters" value={form.password} onChange={set('password')} />
            </div>
            <div>
              <label className="lbl" htmlFor="rg-pass2">Confirm password</label>
              <input id="rg-pass2" type="password" required className="input" placeholder="Repeat your password" value={form.confirmPassword} onChange={set('confirmPassword')} />
            </div>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-slate-500 mt-4">
            <Info size={14} className="mt-0.5 shrink-0" />
            Security Officer and Administrator accounts are provisioned only by an authorized administrator and cannot be self-registered.
          </p>
          <button className="btn-primary w-full mt-5" disabled={busy}>
            {busy ? <span className="spinner" /> : <UserPlus size={17} />} Register
          </button>
          <p className="text-sm text-slate-400 text-center mt-5">
            Already have an account? <Link to="/login" className="text-fuchsia-300 font-semibold hover:underline">Login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
