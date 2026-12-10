import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Plus } from 'lucide-react';
import { api } from '../api/client';

export default function MoodTrackerPage() {
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [logs, setLogs] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [moodScore, setMoodScore] = useState(6);
  const [energyLevel, setEnergyLevel] = useState(6);
  const [sleepHours, setSleepHours] = useState(7.2);
  const [irritability, setIrritability] = useState(2);
  const [anxietyLevel, setAnxietyLevel] = useState(2);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadMood(pid = patientId) {
    try {
      const res = await api.moodList(pid);
      setLogs(res.logs || []);
      setAnalytics(res.analytics || null);
    } catch (err) {
      setError(err.message || 'Failed to load mood logs.');
    }
  }

  useEffect(() => {
    api
      .patients()
      .then((pRes) => {
        const list = pRes.patients || [];
        setPatients(list);
        const defaultId = list.length ? String(list[0].id) : '';
        setPatientId(defaultId);
        return loadMood(defaultId);
      })
      .catch((err) => setError(err.message || 'Failed to load patients.'));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.addMood({
        patient_id: patientId ? Number(patientId) : null,
        log_date: logDate,
        mood_score: moodScore,
        energy_level: energyLevel,
        sleep_hours: sleepHours,
        irritability,
        anxiety_level: anxietyLevel,
        notes,
      });
      setNotes('');
      await loadMood(patientId);
    } catch (err) {
      setError(err.message || 'Failed to save mood check-in.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daily Mood Tracking & Longitudinal Trends</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Track daily mood, activation energy, sleep duration, and mood volatility alongside screening records.
          </p>
        </div>

        <select
          value={patientId}
          onChange={(e) => {
            setPatientId(e.target.value);
            loadMood(e.target.value);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">All Mood Entries</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.patient_code} — {p.full_name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">{error}</div>}

      {/* Analytics KPIs */}
      {analytics && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-[11px] text-slate-500">Logged Days</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900">{analytics.total_entries}</div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-[11px] text-slate-500">Mean Mood (1–10)</div>
            <div className="mt-1 font-mono text-2xl font-bold text-indigo-700">{analytics.avg_mood}</div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-[11px] text-slate-500">Mean Energy (1–10)</div>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-700">{analytics.avg_energy}</div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-[11px] text-slate-500">Mean Sleep (hrs)</div>
            <div className="mt-1 font-mono text-2xl font-bold text-sky-700">{analytics.avg_sleep}h</div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-[11px] text-slate-500">Mood Volatility (SD)</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900">{analytics.mood_volatility}</div>
            <div className="text-[10px] text-slate-400">Sleep–Mood r = {analytics.sleep_mood_correlation}</div>
          </div>
        </div>
      )}

      {analytics?.alerts?.length > 0 && (
        <div className="space-y-2">
          {analytics.alerts.map((alert) => (
            <div key={alert} className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Log Entry Form */}
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
          <h2 className="text-sm font-semibold text-slate-900">Log Daily Check-In</h2>

          <div>
            <label className="block text-xs font-medium text-slate-700">Date</label>
            <input
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          {[
            ['Mood (1=Depressed, 5=Balanced, 10=Elated)', moodScore, setMoodScore, 1, 10, 1],
            ['Energy / Activation (1–10)', energyLevel, setEnergyLevel, 1, 10, 1],
            ['Sleep Duration (hours)', sleepHours, setSleepHours, 0, 14, 0.5],
            ['Irritability (1–10)', irritability, setIrritability, 1, 10, 1],
            ['Anxiety (1–10)', anxietyLevel, setAnxietyLevel, 1, 10, 1],
          ].map(([label, val, setter, min, max, step]) => (
            <div key={label}>
              <div className="flex justify-between text-xs text-slate-700">
                <span>{label}</span>
                <span className="font-mono font-semibold text-indigo-700">{val}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
          ))}

          <div>
            <label className="block text-xs font-medium text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sleep disruption, stressors, routine changes..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Daily Entry'}
          </button>
        </form>

        {/* Trend Charts */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900">Mood, Energy & Sleep Trajectory</h2>
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={logs}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="log_date" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 12]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="mood_score" name="Mood Score" stroke="#4f46e5" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="energy_level" name="Energy Level" stroke="#d97706" strokeWidth={2} />
                  <Line type="monotone" dataKey="sleep_hours" name="Sleep (hrs)" stroke="#0284c7" strokeWidth={2} strokeDasharray="4 4" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900">Recent Check-In Log</h2>
            <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
              {[...logs].reverse().map((l) => (
                <div key={l.id} className="flex items-start justify-between gap-4 py-2.5">
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{l.log_date}</div>
                    {l.notes && <div className="mt-0.5 text-slate-500">{l.notes}</div>}
                  </div>
                  <div className="shrink-0 font-mono text-[11px] text-slate-600">
                    Mood {l.mood_score} • Energy {l.energy_level} • Sleep {l.sleep_hours}h
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
