import React, { useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BrainCircuit, FileSpreadsheet, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import ShapWaterfall from '../components/ShapWaterfall';

const MODELS = [
  { key: 'stacking_ensemble', label: 'Stacking Ensemble (LR + SVM + RF + XGB)' },
  { key: 'xgboost', label: 'XGBoost' },
  { key: 'random_forest', label: 'Random Forest' },
  { key: 'svm', label: 'Support Vector Machine (RBF)' },
  { key: 'logistic_regression', label: 'Logistic Regression' },
  { key: 'decision_tree', label: 'Decision Tree' },
];

export default function ScreeningLabPage({ onOpenReport }) {
  const [samples, setSamples] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedSample, setSelectedSample] = useState('');
  const [selectedPatient, setSelectedPatient] = useState('');
  const [task, setTask] = useState('bipolar_vs_healthy');
  const [modelKey, setModelKey] = useState('stacking_ensemble');
  const [eegOnly, setEegOnly] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [bandMults, setBandMults] = useState({
    'A.delta': 1.0,
    'B.theta': 1.0,
    'C.alpha': 1.0,
    'D.beta': 1.0,
    'E.highbeta': 1.0,
    'F.gamma': 1.0,
  });
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    Promise.all([api.samples(), api.patients()])
      .then(([sRes, pRes]) => {
        setSamples(sRes.samples || []);
        setPatients(pRes.patients || []);
        if (sRes.samples?.length) setSelectedSample(sRes.samples[0].sample_id);
        if (pRes.patients?.length) setSelectedPatient(String(pRes.patients[0].id));
      })
      .catch((err) => setError(err.message || 'Failed to load cohort samples.'));
  }, []);

  async function handleRun(e) {
    e?.preventDefault();
    setError('');
    setRunning(true);
    try {
      const res = await api.runScreening({
        sample_id: selectedSample,
        patient_id: selectedPatient ? Number(selectedPatient) : null,
        task,
        model_key: modelKey,
        eeg_only: eegOnly,
        csv_text: csvText.trim() || null,
        band_multipliers: bandMults,
      });
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  }

  function resetMultipliers() {
    setBandMults({
      'A.delta': 1.0,
      'B.theta': 1.0,
      'C.alpha': 1.0,
      'D.beta': 1.0,
      'E.highbeta': 1.0,
      'F.gamma': 1.0,
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">EEG Screening Lab</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Select a reference EEG recording or upload a feature CSV row to generate screening probabilities and key contributing factors.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Control Panel */}
        <form onSubmit={handleRun} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">1. Link Patient Record (Optional)</label>
            <select
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            >
              <option value="">Unlinked Evaluation</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.patient_code} — {p.full_name} ({p.age}y, {p.sex})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">2. Reference EEG Recording</label>
            <select
              value={selectedSample}
              onChange={(e) => setSelectedSample(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            >
              {samples.map((s) => (
                <option key={s.sample_id} value={s.sample_id}>
                  {s.sample_id} • {s.ground_truth} ({s.age != null ? `${s.age}y` : 'N/A'} {s.sex}, Alpha {s.mean_alpha})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Classification Task</label>
              <select
                value={task}
                onChange={(e) => setTask(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-teal-600 focus:outline-none"
              >
                <option value="bipolar_vs_healthy">Bipolar vs Healthy Control</option>
                <option value="bipolar_vs_depression">Bipolar vs Depressive Disorder</option>
                <option value="bipolar_vs_all">Bipolar vs All Others</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Primary Model</label>
              <select
                value={modelKey}
                onChange={(e) => setModelKey(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs focus:border-indigo-600 focus:outline-none"
              >
                {MODELS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={eegOnly}
              onChange={(e) => setEegOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>EEG-only mode (exclude age, sex, education, and IQ features)</span>
          </label>

          {/* Sensitivity Band Multipliers */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Band Power Perturbation (What-If Sensitivity)
              </span>
              <button
                type="button"
                onClick={resetMultipliers}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              {[
                ['A.delta', 'Delta'],
                ['B.theta', 'Theta'],
                ['C.alpha', 'Alpha'],
                ['D.beta', 'Beta'],
                ['E.highbeta', 'High Beta'],
                ['F.gamma', 'Gamma'],
              ].map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>{label}</span>
                    <span className="font-mono font-semibold">{bandMults[key].toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.05"
                    value={bandMults[key]}
                    onChange={(e) => setBandMults((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Optional CSV Upload */}
          <div>
            <label className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" /> Optional EEG Feature CSV Upload
              </span>
              {csvText && (
                <button
                  type="button"
                  onClick={() => {
                    setCsvText('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Clear CSV
                </button>
              )}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="mt-1.5 block w-full text-xs text-slate-500 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
            />
          </div>

          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}

          <button
            type="submit"
            disabled={running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Running Ensemble & Explanations...' : 'Run Screening & Generate Explanation'}
          </button>
        </form>

        {/* Right Screening Output & SHAP Panel */}
        <div className="space-y-5 lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-2xs">
              <BrainCircuit className="h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-semibold text-slate-800">Ready for EEG Screening</h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Choose a reference EEG recording or upload a feature CSV row, then run screening to view multi-model
                consensus probabilities and key contributing factors.
              </p>
            </div>
          ) : (
            <>
              {/* Prediction Banner */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-700">{result.screening_code}</span>
                      {result.ground_truth && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          Dataset Label: {result.ground_truth}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      Predicted: {result.predicted_label}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Model: {result.model_display} • {result.risk_band} ({result.confidence_tier} Tier)
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        P(Bipolar)
                      </div>
                      <div
                        className={`font-mono text-2xl font-bold ${
                          result.bipolar_probability >= 0.5 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {(result.bipolar_probability * 100).toFixed(1)}%
                      </div>
                    </div>
                    <button
                      onClick={() => onOpenReport(result.screening_id)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open Report
                    </button>
                  </div>
                </div>

                {result.band_multiplier_warning && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                    {result.band_multiplier_warning}
                  </div>
                )}

                {/* 6-Model Consensus Strip */}
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    6-Model Consensus Across Algorithms
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {result.consensus.map((c) => (
                      <div key={c.model_key} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
                        <div className="truncate font-medium text-slate-700">{c.model_name}</div>
                        <div className="mt-0.5 flex items-baseline justify-between">
                          <span className="font-mono font-bold text-slate-900">
                            {(c.bipolar_probability * 100).toFixed(1)}%
                          </span>
                          <span className="text-[10px] text-slate-500">{c.predicted_label.split(' ')[0]}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Local SHAP Waterfall */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">Key Contributing Factors (SHAP)</h3>
                  <p className="text-[11px] text-slate-500">{result.shap_note}</p>
                </div>
                <ShapWaterfall
                  contributions={result.local_shap?.top_contributions || []}
                  baseValue={result.local_shap?.base_value || 0}
                />
              </div>

              {/* Sample AB Band Power */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                <h3 className="text-sm font-semibold text-slate-900">Sample Spectral Band Power (µV²)</h3>
                <div className="mt-3 h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.band_summary}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="mean_power" name="Mean Power (µV²)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>
                  Screening scores are saved to the clinician review queue for formal evaluation. Do not use model
                  probabilities as a standalone clinical diagnosis.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
