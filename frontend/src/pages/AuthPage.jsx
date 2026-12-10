import React, { useState } from 'react';
import { Activity, BrainCircuit, ClipboardCheck, FileText, ShieldAlert, Sparkles } from 'lucide-react';
import { api } from '../api/client';

const DEMO_ACCOUNTS = [
  { label: 'Clinician', email: 'clinician@mindcare.org', pass: 'Clinician#2026', role: 'Dr. Ananya Rao' },
  { label: 'Researcher', email: 'researcher@mindcare.org', pass: 'Research#2026', role: 'Rohan Kulkarni' },
  { label: 'Patient', email: 'patient@mindcare.org', pass: 'Patient#2026', role: 'Meera Deshmukh' },
];

const TYPO_DOMAINS = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com',
};

const BLOCKED_FAKE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
]);

function validateEmailClient(raw) {
  const email = (raw || '').trim().toLowerCase();
  if (!email) return 'Email address is required.';
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
    return 'Enter a valid email address (e.g., name@gmail.com).';
  }
  const [local, domain] = email.split('@');
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return 'Email username cannot start/end with a dot or contain consecutive dots.';
  }
  if (TYPO_DOMAINS[domain]) {
    return `Did you mean ${local}@${TYPO_DOMAINS[domain]}?`;
  }
  if (BLOCKED_FAKE_DOMAINS.has(domain)) {
    return 'Temporary, fake, or placeholder email domains are not allowed.';
  }
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const base = local.split('+')[0];
    if (!/^[a-z0-9.]+$/.test(base)) {
      return 'Gmail addresses may only use letters, numbers, dots (.), and optional +alias.';
    }
    const dotless = base.replace(/\./g, '');
    if (dotless.length < 6 || dotless.length > 30) {
      return 'Gmail usernames must be 6–30 characters (excluding dots).';
    }
    if (new Set(dotless).size === 1) {
      return 'Please enter a valid Gmail username (repeated single-character addresses are not allowed).';
    }
  }
  return '';
}

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('clinician@mindcare.org');
  const [password, setPassword] = useState('Clinician#2026');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('clinician');
  const [department, setDepartment] = useState('Neuropsychiatry Unit');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (mode === 'register') {
      const emailErr = validateEmailClient(email);
      if (emailErr) {
        setError(emailErr);
        return;
      }
      if (password.length < 6 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setError('Password must be at least 6 characters and include both a letter and a number.');
        return;
      }
    }
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ full_name: fullName, email, password, role, department });
      onAuthenticated(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/60 px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/70 lg:grid-cols-12">
        {/* Left Clinical Context Column */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-8 text-slate-100 lg:col-span-6 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-medium text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              Clinical Bipolar Screening Platform
            </div>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-white">
              MindCare AI
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              An explainable clinical decision-support workstation uniting EEG-based screening insights, MDQ symptom
              assessments, daily mood tracking, and clinician-reviewed reporting.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {[
                {
                  icon: BrainCircuit,
                  title: 'EEG-Assisted Screening',
                  desc: 'Rapid probability scoring with clear factor explanations',
                },
                {
                  icon: ClipboardCheck,
                  title: 'MDQ Symptom Screen',
                  desc: 'Structured 13-domain bipolar screening questionnaire',
                },
                {
                  icon: Activity,
                  title: 'Mood & Sleep Journal',
                  desc: 'Longitudinal daily check-ins with trend alerts',
                },
                {
                  icon: FileText,
                  title: 'Clinician Review',
                  desc: 'Sign-off workflow and printable clinical summaries',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
                    <div className="flex items-center gap-2 font-semibold text-indigo-300">
                      <Icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-[11px] leading-relaxed text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Decision-support screening prototype designed to assist qualified clinicians. It does not replace formal
              psychiatric or medical diagnosis.
            </span>
          </div>
        </div>

        {/* Right Sign-in / Registration Form */}
        <div className="p-8 lg:col-span-6 lg:p-10">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {mode === 'login' ? 'Welcome Back' : 'Create Account'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'login' ? 'Sign in to access your clinical portal' : 'Register a new team or patient profile'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="rounded-lg border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              {mode === 'login' ? 'Register' : 'Sign In'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Vikram Menon"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
                    >
                      <option value="clinician">Clinician</option>
                      <option value="researcher">Researcher</option>
                      <option value="patient">Patient</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Department</label>
                    <input
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
              />
              {mode === 'register' && email && validateEmailClient(email) && (
                <p className="mt-1 text-[11px] text-amber-700">{validateEmailClient(email)}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
              />
              {mode === 'register' && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Minimum 6 characters with at least 1 letter and 1 number.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Demo Accounts
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40"
                  >
                    <div className="text-xs font-semibold text-slate-800">{acc.label}</div>
                    <div className="truncate text-[10px] text-slate-500">{acc.role}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
