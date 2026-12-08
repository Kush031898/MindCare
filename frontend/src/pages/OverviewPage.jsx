import React, { useEffect, useState } from 'react';
import { ArrowRight, BrainCircuit, CheckCircle2, ClipboardCheck, Clock, Database, Users } from 'lucide-react';
import { api } from '../api/client';

export default function OverviewPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .overview()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load clinical overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading clinical overview...</div>;
  }
  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">
        {error || 'Unable to load overview data.'}
      </div>
    );
  }

  const best = data.best_model;
  const stack = data.stacking_model;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Clinical Neuro-Screening Overview</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.dataset.name} • {data.dataset.total_records} total EEG recordings • {data.dataset.usable_features} extracted features
          </p>
        </div>
        <button
          onClick={() => onNavigate('screening')}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <BrainCircuit className="h-4 w-4" /> Launch EEG Screening Lab
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Bipolar vs Control Cohort</span>
            <Database className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {data.dataset.bipolar_count} <span className="text-sm font-normal text-slate-400">vs</span> {data.dataset.healthy_count}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            +{data.dataset.depression_count} Depressive disorder differential cases
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Top CV ROC-AUC ({best.model_name})</span>
            <CheckCircle2 className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {(best.cv_roc_auc * 100).toFixed(1)}%
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            Stacking ROC-AUC: {(stack.cv_roc_auc * 100).toFixed(1)}% • F1: {(stack.cv_f1 * 100).toFixed(1)}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered Cohort Patients</span>
            <Users className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">{data.counts.patients}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {data.counts.screenings} EEG screenings • {data.counts.pending_reviews} pending review
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Adjunct Self-Monitoring</span>
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {data.counts.mdq_assessments} <span className="text-sm font-normal text-slate-400">MDQ</span> / {data.counts.mood_logs}{' '}
            <span className="text-sm font-normal text-slate-400">Mood</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Supporting symptom & longitudinal logs</div>
        </div>
      </div>

      {/* Pipeline Module Cards + Recent Screenings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-900">System Architecture Modules</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Direct access to every analytical and clinical stage in the MindCare AI pipeline.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { page: 'eda', title: '1. Dataset Engineering & EDA', desc: 'BRMH cohort audit, missingness, demographics & class balance.' },
              { page: 'bandpower', title: '2. AB Band Power Topomap', desc: 'Delta through Gamma power across 19 scalp electrodes.' },
              { page: 'connectivity', title: '3. COH Connectivity Matrices', desc: '19×19 functional coherence heatmaps and edge effect sizes.' },
              { page: 'pca', title: '4. Feature Selection & PCA', desc: 'SelectKBest ANOVA/MI rankings and 2D PCA cluster separation.' },
              { page: 'models', title: '5–6. ML Suite & SHAP XAI', desc: 'DT, LR, SVM, RF, XGBoost, Stacking, calibration & global SHAP.' },
              { page: 'reports', title: '7–8. Clinician Queue & Reports', desc: 'Sign-off workflow, MDQ integration & printable PDF summaries.' },
            ].map((mod) => (
              <button
                key={mod.page}
                onClick={() => onNavigate(mod.page)}
                className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-left transition hover:border-teal-700/40 hover:bg-teal-50/30"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>{mod.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{mod.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent EEG Screenings</h2>
            <button onClick={() => onNavigate('reports')} className="text-xs font-semibold text-teal-700 hover:underline">
              View all
            </button>
          </div>

          {data.recent_screenings.length === 0 ? (
            <div className="mt-8 rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No screenings recorded yet. Open the EEG Screening Lab to evaluate a BRMH recording or upload CSV features.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recent_screenings.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {s.patient_name || 'Research Sample'}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-500">{s.screening_code}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" /> {s.model_used} • {s.predicted_label}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-slate-900">
                      {(s.bipolar_probability * 100).toFixed(1)}%
                    </div>
                    <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] capitalize text-slate-600">
                      {s.clinician_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
