import React, { useEffect, useState } from 'react';
import { FileText, Plus, UserPlus } from 'lucide-react';
import { api } from '../api/client';

export default function ClinicianReportsPage({ user, onOpenReport }) {
  const [screenings, setScreenings] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('reviewed');
  const [reviewNotes, setReviewNotes] = useState('');
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [newPatient, setNewPatient] = useState({ full_name: '', age: 30, sex: 'F', education_years: 15, iq_score: 108 });
  const [error, setError] = useState('');

  async function loadAll() {
    try {
      const [sRes, pRes] = await Promise.all([api.screenings(), api.patients()]);
      setScreenings(sRes.screenings || []);
      setPatients(pRes.patients || []);
    } catch (err) {
      setError(err.message || 'Failed to load screening queue.');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveReview(e) {
    e.preventDefault();
    if (!selectedId) return;
    setError('');
    try {
      await api.reviewScreening(selectedId, { clinician_status: reviewStatus, clinician_notes: reviewNotes });
      setSelectedId(null);
      setReviewNotes('');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to save review.');
    }
  }

  async function handleAddPatient(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createPatient(newPatient);
      setShowNewPatient(false);
      setNewPatient({ full_name: '', age: 30, sex: 'F', education_years: 15, iq_score: 108 });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to register patient.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Clinician Dashboard, Patient Registry & Reports</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Review EEG screening records, append clinician sign-off notes, manage patients, and print PDF screening reports.
          </p>
        </div>
        {user?.role !== 'patient' && (
          <button
            onClick={() => setShowNewPatient((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <UserPlus className="h-3.5 w-3.5" /> Register Patient
          </button>
        )}
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">{error}</div>}

      {showNewPatient && (
        <form onSubmit={handleAddPatient} className="grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-2xs sm:grid-cols-6">
          <input
            required
            placeholder="Full Name"
            value={newPatient.full_name}
            onChange={(e) => setNewPatient((p) => ({ ...p, full_name: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs sm:col-span-2"
          />
          <input
            type="number"
            placeholder="Age"
            value={newPatient.age}
            onChange={(e) => setNewPatient((p) => ({ ...p, age: Number(e.target.value) }))}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <select
            value={newPatient.sex}
            onChange={(e) => setNewPatient((p) => ({ ...p, sex: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="F">Female (F)</option>
            <option value="M">Male (M)</option>
          </select>
          <input
            type="number"
            placeholder="IQ"
            value={newPatient.iq_score}
            onChange={(e) => setNewPatient((p) => ({ ...p, iq_score: Number(e.target.value) }))}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
            <Plus className="h-3.5 w-3.5" /> Save
          </button>
        </form>
      )}

      {/* Screening Queue */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900">EEG Screening Queue</h2>
        {screenings.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No EEG screenings recorded yet. Run an evaluation in the EEG Screening Lab to populate this queue.
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2">Screening Code</th>
                  <th className="py-2">Patient / Sample</th>
                  <th className="py-2">Model</th>
                  <th className="py-2">Prediction</th>
                  <th className="py-2 text-right">P(Bipolar)</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {screenings.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 font-mono font-semibold text-slate-900">{s.screening_code}</td>
                    <td className="py-2.5">
                      <div className="font-medium text-slate-900">{s.patient_name || 'Research Evaluation'}</div>
                      <div className="font-mono text-[10px] text-slate-500">{s.source_sample_id}</div>
                    </td>
                    <td className="py-2.5 text-slate-600">{s.model_used}</td>
                    <td className="py-2.5 font-medium text-slate-800">{s.predicted_label}</td>
                    <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                      {(s.bipolar_probability * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          s.clinician_status === 'follow_up_recommended'
                            ? 'bg-amber-100 text-amber-800'
                            : s.clinician_status === 'reviewed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {s.clinician_status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {user?.role !== 'patient' && (
                          <button
                            onClick={() => {
                              setSelectedId(s.id);
                              setReviewStatus(s.clinician_status);
                              setReviewNotes(s.clinician_notes || '');
                            }}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Review
                          </button>
                        )}
                        <button
                          onClick={() => onOpenReport(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <FileText className="h-3 w-3" /> Report
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedId && (
          <form onSubmit={handleSaveReview} className="mt-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div className="text-xs font-semibold text-slate-900">Clinician Sign-Off (Screening #{selectedId})</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="pending_review">Pending Review</option>
                <option value="reviewed">Reviewed</option>
                <option value="follow_up_recommended">Follow-Up Recommended</option>
              </select>
              <input
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Clinical impression & recommended follow-up..."
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs sm:col-span-2"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                Save Review
              </button>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Patient Roster */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900">Registered Patient & Research Roster</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2">Code</th>
                <th className="py-2">Name</th>
                <th className="py-2">Age / Sex</th>
                <th className="py-2">Cohort</th>
                <th className="py-2 text-right">Screenings</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 font-mono font-semibold text-indigo-700">{p.patient_code}</td>
                  <td className="py-2 font-medium text-slate-900">{p.full_name}</td>
                  <td className="py-2 font-mono text-slate-600">
                    {p.age}y / {p.sex}
                  </td>
                  <td className="py-2 text-slate-600">{p.cohort_group}</td>
                  <td className="py-2 text-right font-mono">{p.screening_count}</td>
                  <td className="py-2 text-slate-500">{p.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
