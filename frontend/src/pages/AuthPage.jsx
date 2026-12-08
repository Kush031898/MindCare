import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
        {/* Left Clinical Context Column */}
        <div className="flex flex-col justify-between bg-slate-900 p-8 text-slate-100 lg:col-span-6 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-medium text-teal-300">
              BRMH Resting-State QEEG • Explainable Screening
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              MindCare AI
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Explainable Electroencephalogram (EEG) bipolar disorder screening workstation integrating Absolute Band
              Power, inter-channel Coherence matrices, multi-model stacking ensembles, SHAP attributions, MDQ
              assessments, and longitudinal mood monitoring.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-800/50 p-3">
                <div className="font-mono text-base font-semibold text-teal-300">1,144</div>
                <div className="mt-0.5 text-slate-400">EEG AB, COH & Demographic Features</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-800/50 p-3">
                <div className="font-mono text-base font-semibold text-teal-300">6 Models</div>
                <div className="mt-0.5 text-slate-400">DT, LR, SVM, RF, XGBoost & Stacking</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-800/50 p-3">
                <div className="font-mono text-base font-semibold text-teal-300">19 Channels</div>
                <div className="mt-0.5 text-slate-400">10-20 Montage Across 6 Freq Bands</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-800/50 p-3">
                <div className="font-mono text-base font-semibold text-teal-300">SHAP + MDQ</div>
                <div className="mt-0.5 text-slate-400">Feature-Level XAI & Clinical Adjunct</div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Research-oriented screening prototype. Intended solely to support preliminary clinical evaluation and never
              replaces formal diagnosis by qualified mental health professionals.
            </span>
          </div>
        </div>

        {/* Right Sign-in / Registration Form */}
        <div className="p-8 lg:col-span-6 lg:p-10">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              {mode === 'login' ? 'Workstation Sign In' : 'Create Research / Clinical Account'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              {mode === 'login' ? 'Register account' : 'Back to sign in'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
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
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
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
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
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
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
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
              className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In to Workstation' : 'Create Account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Demo Credentials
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
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-teal-600 hover:bg-teal-50/40"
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
