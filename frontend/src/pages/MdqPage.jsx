import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { api } from '../api/client';

export default function MdqPage() {
  const [domains, setDomains] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [items, setItems] = useState(Array(13).fill(false));
  const [samePeriod, setSamePeriod] = useState(false);
  const [impairment, setImpairment] = useState('minor');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [latestCreated, setLatestCreated] = useState(null);
  const [error, setError] = useState('');

  async function loadData() {
    try {
      const [mRes, pRes] = await Promise.all([api.mdqList(), api.patients()]);
      setDomains(mRes.domains || []);
      setAssessments(mRes.assessments || []);
      setPatients(pRes.patients || []);
      if (pRes.patients?.length && !patientId) setPatientId(String(pRes.patients[0].id));
    } catch (err) {
      setError(err.message || 'Failed to load MDQ records.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitMdq({
        patient_id: patientId ? Number(patientId) : null,
        q1_items: items,
        q2_same_period: samePeriod,
        q3_impairment_level: impairment,
        notes,
      });
      setLatestCreated(res.assessment);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to save MDQ assessment.');
    } finally {
      setSubmitting(false);
    }
  }

  const endorsedCount = items.filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Mood Disorder Questionnaire (MDQ) Supporting Module</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Adjunct symptom-history screening tool scored alongside EEG biomarkers (threshold: ≥7 items, clustered period, moderate/serious impairment).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Patient / Case</label>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              >
                <option value="">Self / Unlinked Assessment</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.patient_code} — {p.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Endorsed Symptoms</div>
              <div className="font-mono text-lg font-bold text-slate-900">{endorsedCount} / 13</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              Part 1: Lifetime Symptom Domains (check all experienced during an elevated/irritable period)
            </div>
            <div className="grid grid-cols-1 gap-2">
              {domains.map((d, idx) => (
                <label
                  key={d.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                    items[idx] ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={items[idx]}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = e.target.checked;
                      setItems(next);
                    }}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <div className="font-semibold text-slate-800">
                      {d.id}. {d.domain}
                    </div>
                    <div className="text-[11px] text-slate-500">{d.prompt}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold text-slate-800">Part 2: Temporal Clustering</div>
              <p className="mt-0.5 text-[11px] text-slate-500">Did several checked experiences occur during the same period?</p>
              <div className="mt-2 flex gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5">
                  <input type="radio" checked={samePeriod} onChange={() => setSamePeriod(true)} /> Yes
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="radio" checked={!samePeriod} onChange={() => setSamePeriod(false)} /> No
                </label>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-800">Part 3: Functional Impact</div>
              <select
                value={impairment}
                onChange={(e) => setImpairment(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="no_problem">No problem</option>
                <option value="minor">Minor problem</option>
                <option value="moderate">Moderate problem</option>
                <option value="serious">Serious problem</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Clinical Context / Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional interview context or sleep/trigger observations..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>

          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <ClipboardCheck className="h-4 w-4" />
            {submitting ? 'Scoring & Saving...' : 'Score & Save MDQ Assessment'}
          </button>
        </form>

        <div className="space-y-5 lg:col-span-5">
          {latestCreated && (
            <div
              className={`rounded-2xl border p-5 shadow-2xs ${
                latestCreated.screen_positive
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-emerald-200 bg-emerald-50/70'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" /> Saved MDQ Result
              </div>
              <div className="mt-2 text-sm font-bold text-slate-900">{latestCreated.interpretation}</div>
              <div className="mt-1 font-mono text-xs text-slate-600">
                Items: {latestCreated.symptom_count}/13 • Same period: {latestCreated.q2_same_period ? 'Yes' : 'No'} •
                Impact: {latestCreated.q3_impairment_level}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900">MDQ Assessment History</h2>
            <div className="mt-3 space-y-2.5">
              {assessments.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {a.patient_name || 'Unlinked'} ({a.patient_code || `MDQ-${a.id}`})
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        a.screen_positive ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {a.screen_positive ? 'Positive Screen' : 'Negative / Subthreshold'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-600">
                    Score: {a.symptom_count}/13 • Clustered: {a.q2_same_period ? 'Yes' : 'No'} • Impact:{' '}
                    {a.q3_impairment_level}
                  </div>
                  {a.notes && <p className="mt-1 text-[11px] text-slate-500">{a.notes}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
