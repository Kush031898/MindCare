import React, { useState } from 'react';
import { Activity, CheckCircle2, ShieldAlert, Stethoscope } from 'lucide-react';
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
          : await api.register({
              full_name: fullName,
              email,
              password,
              role,
              department: role === 'patient' ? null : department,
            });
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
        <div className="flex flex-col justify-between bg-slate-950 p-8 text-slate-100 lg:col-span-6 lg:p-10">
          <div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-indigo-300">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 ring-1 ring-indigo-400/30">
                <Stethoscope className="h-4 w-4 text-indigo-300" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">MindCare Clinical Portal</div>
                <div className="text-[11px] font-normal text-slate-400">Neuropsychiatry &amp; Mood Assessment</div>
              </div>
            </div>

            <h1 className="mt-6 text-2xl font-bold leading-snug tracking-tight text-white">
              Structured bipolar screening, backed by EEG &amp; longitudinal care.
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Built for outpatient psychiatry teams and patients to review resting-state EEG findings alongside symptom
              history and daily sleep-mood records.
            </p>

            {/* Clinical EEG Trace & Screening Preview Card */}
            <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <Activity className="h-3.5 w-3.5 text-emerald-400" />
                  Resting-State EEG Reference Trace
                </span>
                <span className="font-mono text-[10px] text-slate-400">10–20 Montage • 25 mm/s</span>
              </div>

              <svg viewBox="0 0 360 112" className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-950/90">
                {/* Subtle clinical gridlines */}
                <g stroke="#1e293b" strokeWidth="0.7">
                  <line x1="0" y1="28" x2="360" y2="28" />
                  <line x1="0" y1="56" x2="360" y2="56" />
                  <line x1="0" y1="84" x2="360" y2="84" />
                  <line x1="72" y1="0" x2="72" y2="112" />
                  <line x1="144" y1="0" x2="144" y2="112" />
                  <line x1="216" y1="0" x2="216" y2="112" />
                  <line x1="288" y1="0" x2="288" y2="112" />
                </g>

                {/* Channel labels */}
                <text x="8" y="25" className="fill-slate-400 font-mono text-[8px]">F3–Fz</text>
                <text x="8" y="55" className="fill-slate-400 font-mono text-[8px]">Cz</text>
                <text x="8" y="85" className="fill-slate-400 font-mono text-[8px]">Pz–O1</text>

                {/* Channel 1: Frontal */}
                <path
                  d="M42 26 Q50 18 58 26 T74 26 Q82 14 90 27 T106 25 Q114 34 122 24 T138 26 Q146 17 154 27 T170 25 Q178 33 186 24 T202 27 Q210 16 218 26 T234 25 Q242 35 250 25 T266 26 Q274 18 282 27 T298 25 Q306 32 314 25 T330 26 T352 25"
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth="1.4"
                />
                {/* Channel 2: Central */}
                <path
                  d="M42 56 Q48 49 54 56 T66 56 Q72 64 78 55 T90 56 Q96 47 102 57 T114 55 Q120 63 126 56 T138 55 Q144 48 150 56 T162 56 Q168 65 174 55 T186 57 Q192 49 198 56 T210 55 Q216 62 222 56 T234 55 Q240 48 246 57 T258 55 Q264 63 270 56 T282 55 Q288 49 294 56 T306 56 Q312 63 318 55 T330 56 T352 56"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                />
                {/* Channel 3: Posterior Alpha */}
                <path
                  d="M42 84 Q47 73 52 84 T62 84 Q67 74 72 84 T82 84 Q87 72 92 84 T102 84 Q107 75 112 84 T122 84 Q127 72 132 84 T142 84 Q147 74 152 84 T162 84 Q167 72 172 84 T182 84 Q187 75 192 84 T202 84 Q207 73 212 84 T222 84 Q227 75 232 84 T242 84 Q247 73 252 84 T262 84 Q267 75 272 84 T282 84 Q287 73 292 84 T302 84 Q307 74 312 84 T322 84 Q327 73 332 84 T342 84 T352 84"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.4"
                />

                {/* Calibration marker */}
                <path d="M338 97 L338 105 L350 105" fill="none" stroke="#94a3b8" strokeWidth="1" />
                <text x="307" y="104" className="fill-slate-400 font-mono text-[7px]">50 µV</text>
              </svg>

              <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-slate-950/70 px-2.5 py-2">
                  <div className="text-slate-400">MDQ Screen</div>
                  <div className="mt-0.5 font-semibold text-white">13 Domains</div>
                </div>
                <div className="rounded-lg bg-slate-950/70 px-2.5 py-2">
                  <div className="text-slate-400">Mood &amp; Sleep</div>
                  <div className="mt-0.5 font-semibold text-white">Daily Trends</div>
                </div>
                <div className="rounded-lg bg-slate-950/70 px-2.5 py-2">
                  <div className="text-slate-400">Care Output</div>
                  <div className="mt-0.5 font-semibold text-emerald-300">PDF Report</div>
                </div>
              </div>
            </div>

            {/* Informative Care Steps / Role Guide */}
            <div className="mt-5 space-y-2.5 text-xs">
              {mode === 'register' ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                    Account Role Guide
                  </div>
                  <ul className="mt-2 space-y-1.5 text-[11px] text-slate-300">
                    <li>
                      <strong className="text-white">Clinician:</strong> Manage patients, sign off EEG screenings, and print clinical summaries.
                    </li>
                    <li>
                      <strong className="text-white">Researcher:</strong> Explore biomarker projections, classifier benchmarks, and SHAP drivers.
                    </li>
                    <li>
                      <strong className="text-white">Patient:</strong> Log daily mood &amp; sleep check-ins and complete MDQ self-assessments.
                    </li>
                  </ul>
                </div>
              ) : (
                <div className="space-y-2">
                  {[
                    'Upload or select a resting-state EEG recording to review differential risk factors.',
                    'Pair EEG screening scores with MDQ symptom history and 7-day sleep-mood patterns.',
                    'Record clinician notes and export structured printable reports for follow-up visits.',
                  ].map((line) => (
                    <div key={line} className="flex items-start gap-2 text-[11px] text-slate-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              For clinical decision support only. Findings must be interpreted alongside formal evaluation by a qualified
              psychiatrist or neurologist.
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
                    placeholder={role === 'patient' ? 'Meera Deshmukh' : 'Dr. Vikram Menon'}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Role</label>
                    <select
                      value={role}
                      onChange={(e) => {
                        const nextRole = e.target.value;
                        setRole(nextRole);
                        if (nextRole !== 'patient' && !department) {
                          setDepartment('Neuropsychiatry Unit');
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none"
                    >
                      <option value="clinician">Clinician</option>
                      <option value="researcher">Researcher</option>
                      <option value="patient">Patient</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Department{' '}
                      {role === 'patient' && (
                        <span className="font-normal text-slate-400">(Disabled for patients)</span>
                      )}
                    </label>
                    <input
                      disabled={role === 'patient'}
                      value={role === 'patient' ? '' : department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder={role === 'patient' ? 'Not applicable' : 'Neuropsychiatry Unit'}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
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
