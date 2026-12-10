import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { api } from '../api/client';

const MODEL_COLORS = {
  stacking_ensemble: '#4f46e5',
  xgboost: '#0284c7',
  random_forest: '#059669',
  svm: '#d97706',
  logistic_regression: '#64748b',
  decision_tree: '#e11d48',
};

export default function ModelsShapPage({ user }) {
  const [task, setTask] = useState('bipolar_vs_healthy');
  const [eegOnly, setEegOnly] = useState(false);
  const [bundle, setBundle] = useState(null);
  const [selectedModel, setSelectedModel] = useState('stacking_ensemble');
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .modelComparison(task, eegOnly)
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load model comparison.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [task, eegOnly]);

  async function handleRetrain() {
    setError('');
    setRetraining(true);
    try {
      await api.retrainModels({ task, eeg_only: eegOnly, k_features: 45 });
      // Poll background training status until completion
      for (let i = 0; i < 120; i += 1) {
        await new Promise((r) => setTimeout(r, 1500));
        const st = await api.retrainStatus();
        if (st.status === 'completed') {
          const updated = await api.modelComparison(task, eegOnly);
          setBundle(updated);
          return;
        }
        if (st.status === 'failed') {
          throw new Error(st.error || 'Model retraining failed.');
        }
      }
      throw new Error('Retraining timed out while waiting for completion.');
    } catch (err) {
      setError(err.message || 'Failed to retrain models.');
    } finally {
      setRetraining(false);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading 6-model benchmark & SHAP summary...</div>;
  }
  if (!bundle) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">
        {error || 'Unable to load model benchmarks.'}
      </div>
    );
  }

  const cm = bundle.confusion_matrices?.[selectedModel];
  const rocData = bundle.roc_curves?.[selectedModel] || [];
  const calData = bundle.calibration_curves?.[selectedModel] || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Model Benchmarks, Calibration & Global SHAP</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            5-fold Stratified CV + 20% Holdout evaluation across Decision Tree, LR, SVM, Random Forest, XGBoost & Stacking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={task}
            onChange={(e) => setTask(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="bipolar_vs_healthy">Bipolar vs Healthy</option>
            <option value="bipolar_vs_depression">Bipolar vs Depression</option>
            <option value="bipolar_vs_all">Bipolar vs All</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input type="checkbox" checked={eegOnly} onChange={(e) => setEegOnly(e.target.checked)} />
            EEG-only
          </label>

          {user?.role !== 'patient' && (
            <button
              onClick={handleRetrain}
              disabled={retraining}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retraining ? 'animate-spin' : ''}`} />
              {retraining ? 'Retraining...' : 'Re-run 5-Fold CV'}
            </button>
          )}
        </div>
      </div>

      {/* Comparison Table */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">{error}</div>
      )}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900">
          Classifier Comparison ({bundle.sample_count} samples • Top-{bundle.k_features} features)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2">Model</th>
                <th className="py-2 text-right">CV ROC-AUC</th>
                <th className="py-2 text-right">CV PR-AUC</th>
                <th className="py-2 text-right">Accuracy</th>
                <th className="py-2 text-right">Precision</th>
                <th className="py-2 text-right">Recall</th>
                <th className="py-2 text-right">Specificity</th>
                <th className="py-2 text-right">F1</th>
                <th className="py-2 text-right">Brier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundle.comparison.map((m, idx) => (
                <tr
                  key={m.model_key}
                  onClick={() => setSelectedModel(m.model_key)}
                  className={`cursor-pointer transition hover:bg-slate-50 ${
                    selectedModel === m.model_key ? 'bg-indigo-50/60' : ''
                  }`}
                >
                  <td className="py-2 font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: MODEL_COLORS[m.model_key] || '#4f46e5' }}
                      />
                      {m.model_name}
                      {idx === 0 && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                          Best CV AUC
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="py-2 text-right font-mono font-bold text-slate-900">{(m.cv_roc_auc * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono">{(m.cv_pr_auc * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono">{(m.cv_accuracy * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono">{(m.cv_precision * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono">{(m.cv_recall * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono">{(m.cv_specificity * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono font-semibold">{(m.cv_f1 * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right font-mono text-slate-600">{m.brier_score.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 text-[11px] text-slate-400">
          Click any model row to inspect its ROC curve, probability calibration reliability plot, and confusion matrix below.
        </div>
      </div>

      {/* ROC + Calibration + Confusion Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">ROC Curve ({selectedModel.replace(/_/g, ' ')})</h3>
          <div className="mt-3 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rocData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 10 }} label={{ value: 'FPR', position: 'insideBottom', offset: -2, fontSize: 10 }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="tpr" name="TPR" stroke="#4f46e5" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Probability Calibration Curve</h3>
          <div className="mt-3 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={calData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="predicted" type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="observed" name="Observed Fraction" stroke="#0284c7" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Out-of-Fold Confusion Matrix</h3>
          {cm && (
            <div className="mt-5 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="text-[11px] text-emerald-800">True Negative ({cm.labels[0]})</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">{cm.tn}</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <div className="text-[11px] text-rose-800">False Positive</div>
                <div className="mt-1 font-mono text-2xl font-bold text-rose-900">{cm.fp}</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-[11px] text-amber-800">False Negative</div>
                <div className="mt-1 font-mono text-2xl font-bold text-amber-900">{cm.fn}</div>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <div className="text-[11px] text-indigo-800">True Positive ({cm.labels[1]})</div>
                <div className="mt-1 font-mono text-2xl font-bold text-indigo-900">{cm.tp}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Global SHAP Importance + Stacking Meta-Weights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-8">
          <h2 className="text-sm font-semibold text-slate-900">Global SHAP Feature Importance (Mean |SHAP|)</h2>
          <p className="text-[11px] text-slate-500">{bundle.global_shap?.explainer}</p>
          <div className="mt-3 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(bundle.global_shap?.top_features || []).slice(0, 12)} layout="vertical" margin={{ left: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="feature" width={190} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="mean_abs_shap" name="Mean |SHAP|" fill="#4f46e5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
          <h2 className="text-sm font-semibold text-slate-900">Stacking Meta-Learner Weights</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Logistic Regression meta-classifier weights learned over out-of-fold base predictions.
          </p>
          <div className="mt-4 space-y-2.5">
            {(bundle.global_shap?.stacking_meta_weights || []).map((w) => (
              <div key={w.base_model} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-mono font-semibold text-slate-800">{w.base_model}</span>
                <span className="font-mono font-bold text-indigo-700">{w.meta_weight.toFixed(4)}</span>
              </div>
            ))}
          </div>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">Top Feature Interpretations</h3>
          <div className="mt-2 space-y-2 text-[11px]">
            {(bundle.global_shap?.top_features || []).slice(0, 4).map((f) => (
              <div key={f.feature} className="rounded border border-slate-100 bg-slate-50/70 p-2">
                <div className="font-mono font-semibold text-slate-800">{f.feature}</div>
                <div className="text-slate-500">{f.interpretation}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
