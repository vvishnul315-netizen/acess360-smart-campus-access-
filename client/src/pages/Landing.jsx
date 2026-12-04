import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, QrCode, ScanLine, Users, Siren, BarChart3, MapPin, Menu, X,
  ArrowRight, CheckCircle2, Building2, BellRing, LockKeyhole,
} from 'lucide-react';
import { CampusMap } from '../components/common';

const FEATURES = [
  { icon: QrCode, title: 'QR-Based Access', text: 'Unique personal QR passes for students and employees, verified by the backend on every scan — never trusted blindly.' },
  { icon: Users, title: 'Visitor Management', text: 'Visitor applications and employee invitations with admin approval, temporary passes and automatic expiry.' },
  { icon: ScanLine, title: 'Live Gate Verification', text: 'Security officers scan passes at the gate and record entry and exit instantly, with clear valid / expired / unauthorized indicators.' },
  { icon: Siren, title: 'Emergency Reporting', text: 'Students, employees and visitors can report incidents in seconds; security and admin teams see them in real time.' },
  { icon: BarChart3, title: 'Security Analytics', text: 'Entry trends, visitor statistics, occupancy and incident reports — all computed from real campus records.' },
  { icon: LockKeyhole, title: 'Role-Based Security', text: 'Separate dashboards for students, employees, visitors, security officers and administrators, enforced on the server.' },
];

const STEPS = [
  { n: '1', title: 'Register & Verify', text: 'Create your account with your campus role. Your identity is stored securely with hashed passwords.' },
  { n: '2', title: 'Get Your QR Pass', text: 'Students and employees receive a personal QR access pass; approved visitors get a temporary pass.' },
  { n: '3', title: 'Scan at the Gate', text: 'Security verifies your pass through the backend and records your entry or exit.' },
  { n: '4', title: 'Stay Protected', text: 'Report emergencies, follow announcements and check your access history anytime.' },
];

export default function Landing() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen" style={{ background: 'radial-gradient(1100px 520px at 85% -10%, rgba(217, 70, 239,.28), transparent 60%), radial-gradient(800px 420px at -10% 30%, rgba(232, 121, 249,.14), transparent 55%), #0d0616' }}>
      {/* Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#0d0616]/80 border-b border-fuchsia-500/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 text-white"><ShieldCheck size={22} /></span>
            <span className="leading-tight">
              <span className="block font-extrabold text-white text-lg tracking-tight">Access<span className="text-fuchsia-400">360</span></span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-slate-400">SVCE Campus Security</span>
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#features" className="hover:text-fuchsia-300 transition">Features</a>
            <a href="#how" className="hover:text-fuchsia-300 transition">How It Works</a>
            <a href="#overview" className="hover:text-fuchsia-300 transition">Security Overview</a>
            <a href="#location" className="hover:text-fuchsia-300 transition">Campus Location</a>
          </nav>
          <div className="hidden md:flex items-center gap-3">
            <Link to="/login" className="btn-ghost !py-2">Login</Link>
            <Link to="/register" className="btn-primary !py-2">Register</Link>
          </div>
          <button className="md:hidden text-slate-200" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="md:hidden px-4 pb-4 flex flex-col gap-2 text-slate-200">
            <a href="#features" onClick={() => setOpen(false)}>Features</a>
            <a href="#how" onClick={() => setOpen(false)}>How It Works</a>
            <a href="#overview" onClick={() => setOpen(false)}>Security Overview</a>
            <a href="#location" onClick={() => setOpen(false)}>Campus Location</a>
            <div className="flex gap-3 pt-2">
              <Link to="/login" className="btn-ghost !py-2 flex-1">Login</Link>
              <Link to="/register" className="btn-primary !py-2 flex-1">Register</Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-14 grid lg:grid-cols-2 gap-12 items-center">
        <div className="anim-fade-up">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-fuchsia-300 bg-pink-500/10 border border-pink-500/30 rounded-full px-3 py-1.5">
            <BellRing size={13} /> Smart Campus Access &amp; Security — SVCE
          </span>
          <h1 className="mt-5 text-4xl sm:text-5xl xl:text-6xl font-extrabold text-white leading-[1.08]">
            Smarter Access.<br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-300">Safer Campus.</span>
          </h1>
          <p className="mt-5 text-slate-400 text-lg max-w-xl">
            Access360 digitizes campus entry and exit, visitor registration, identity verification,
            QR-based access, security monitoring and emergency reporting for the SVCE campus — in one secure platform.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/register" className="btn-primary text-base">Get Your Access Pass <ArrowRight size={18} /></Link>
            <a href="#how" className="btn-ghost text-base">See How It Works</a>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-7 gap-y-2 text-sm text-slate-300">
            {['Backend-verified QR passes', 'Automatic visitor pass expiry', 'Real-time occupancy'].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><CheckCircle2 size={16} className="text-emerald-400" /> {t}</span>
            ))}
          </div>
        </div>
        <div className="anim-fade-up delay-2">
          <div className="glass anim-glow p-6 max-w-md mx-auto anim-float">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold text-white"><ShieldCheck className="text-fuchsia-400" /> Digital Access Pass</span>
              <span className="text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 rounded-full px-2 py-0.5">ACTIVE</span>
            </div>
            <div className="mt-5 flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-pink-500 flex items-center justify-center text-2xl font-extrabold text-white">SV</div>
              <div>
                <p className="text-white font-semibold text-lg leading-tight">SVCE Campus Member</p>
                <p className="text-slate-400 text-sm">Student · Computer Science &amp; Engineering</p>
                <p className="text-slate-500 text-xs mt-1">Pass verified by Access360 backend on every scan</p>
              </div>
            </div>
            <div className="mt-5 bg-white rounded-xl p-3 w-36 h-36 mx-auto flex items-center justify-center">
              <QrCode size={110} className="text-slate-900" />
            </div>
            <p className="text-center text-xs text-slate-500 mt-3">Sample pass preview — your real QR is generated after login.</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <h2 className="text-3xl font-extrabold text-white text-center">Key Features</h2>
        <p className="text-slate-400 text-center mt-2 max-w-2xl mx-auto">Everything a modern campus needs to manage access safely — without paper registers or manual checks.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-10">
          {FEATURES.map((f, i) => (
            <div key={f.title} className={`glass glass-hover p-6 anim-fade-up delay-${(i % 3) + 1}`}>
              <f.icon className="text-fuchsia-400" size={30} />
              <h3 className="font-bold text-white mt-3">{f.title}</h3>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <h2 className="text-3xl font-extrabold text-white text-center">How the System Works</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
          {STEPS.map((s) => (
            <div key={s.n} className="glass p-6 text-center">
              <div className="w-11 h-11 mx-auto rounded-full bg-gradient-to-br from-violet-600 to-pink-500 text-white font-extrabold flex items-center justify-center text-lg">{s.n}</div>
              <h3 className="font-bold text-white mt-3">{s.title}</h3>
              <p className="text-sm text-slate-400 mt-1.5">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Security overview */}
      <section id="overview" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="glass p-8 grid md:grid-cols-3 gap-8 items-center">
          <div className="md:col-span-2">
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2"><Building2 className="text-fuchsia-400" /> Campus Security Overview</h2>
            <p className="text-slate-400 mt-3 leading-relaxed">
              Every entry and exit at SVCE is recorded against a verified identity. Security officers monitor live
              gate activity and current campus occupancy, administrators review visitor approvals and incident
              reports, and every security-relevant action is written to an audit log. Passwords are hashed,
              sessions expire automatically, and QR codes carry only an opaque token — no personal data.
            </p>
          </div>
          <ul className="space-y-3 text-sm">
            {[['Backend verification', 'Passes are checked server-side for status, permission and expiry.'],
              ['Duplicate protection', 'Repeat scans within seconds are flagged automatically.'],
              ['Full audit trail', 'Logins, approvals, revocations and scans are all logged.']].map(([t, d]) => (
              <li key={t} className="bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg p-3">
                <p className="font-semibold text-slate-100">{t}</p><p className="text-slate-400">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Location */}
      <section id="location" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <h2 className="text-3xl font-extrabold text-white text-center mb-2">SVCE Campus Location</h2>
        <p className="text-slate-400 text-center mb-8 flex items-center justify-center gap-1.5"><MapPin size={16} className="text-fuchsia-400" /> Sri Venkateswara College of Engineering, Sriperumbudur, Tamil Nadu</p>
        <div className="max-w-4xl mx-auto"><CampusMap /></div>
      </section>

      {/* Footer */}
      <footer className="border-t border-fuchsia-500/10 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid sm:grid-cols-3 gap-8 text-sm">
          <div>
            <p className="flex items-center gap-2 font-extrabold text-white text-base"><ShieldCheck className="text-fuchsia-400" /> Access360</p>
            <p className="text-slate-400 mt-2">Smarter Access. Safer Campus.<br />Smart Campus Access and Security Management System for SVCE.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-200 mb-2">Platform</p>
            <ul className="space-y-1.5 text-slate-400">
              <li><a href="#features" className="hover:text-fuchsia-300">Features</a></li>
              <li><a href="#how" className="hover:text-fuchsia-300">How It Works</a></li>
              <li><Link to="/register" className="hover:text-fuchsia-300">Register</Link></li>
              <li><Link to="/login" className="hover:text-fuchsia-300">Login</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-slate-200 mb-2">Safety Note</p>
            <p className="text-slate-400">Access360 is a campus reporting and access system. It is not a replacement for emergency services — in an emergency, call 112.</p>
          </div>
        </div>
        <div className="border-t border-fuchsia-500/10 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} Access360 · SVCE Campus · Built for smarter, safer campus access.</div>
      </footer>
    </div>
  );
}
