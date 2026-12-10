import React from 'react';
import { Printer, X } from 'lucide-react';

export default function PrintableReport({ detail, onClose }) {
  if (!detail?.screening) return null;
  const s = detail.screening;
  const mdq = detail.latest_mdq;
  const shapTop = s.shap_summary?.top_contributions || [];
  const consensus = s.snapshot?.consensus || [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-8">
      <div className="print-surface w-full max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-10">
        <div className="no-print mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Preliminary Neuro-Screening Report Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>
        </div>

        {/* Report Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              MindCare AI • Clinical Screening Unit
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Preliminary Bipolar EEG Screening Summary
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Screening ID: <span className="font-mono font-semibold text-slate-700">{s.screening_code}</span> • Generated{' '}
              {s.created_at}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Primary Classification</div>
            <div className="mt-0.5 text-lg font-bold text-slate-900">{s.predicted_label}</div>
            <div className="font-mono text-xs text-slate-600">
              P(Bipolar) = {(s.bipolar_probability * 100).toFixed(1)}% • {s.risk_band}
            </div>
          </div>
        </div>

        {/* Patient & Recording Metadata */}
        <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
          <div>
            <div className="text-slate-500">Patient / Case</div>
            <div className="mt-0.5 font-semibold text-slate-900">{s.patient_name || 'Unlinked Research Sample'}</div>
            <div className="font-mono text-[11px] text-slate-500">{s.patient_code || s.source_sample_id}</div>
          </div>
          <div>
            <div className="text-slate-500">Demographics</div>
            <div className="mt-0.5 font-semibold text-slate-900">
              {s.patient_age ? `${s.patient_age} yrs` : 'N/A'} • {s.patient_sex || 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500">Source: {s.source_sample_id}</div>
          </div>
          <div>
            <div className="text-slate-500">Model & Task</div>
            <div className="mt-0.5 font-semibold text-slate-900">{s.model_used}</div>
            <div className="font-mono text-[11px] text-slate-500">{s.task_name}</div>
          </div>
          <div>
            <div className="text-slate-500">Clinician Review</div>
            <div className="mt-0.5 font-semibold capitalize text-slate-900">
              {(s.clinician_status || '').replace(/_/g, ' ')}
            </div>
            <div className="text-[11px] text-slate-500">{s.reviewed_by_name || 'Awaiting sign-off'}</div>
          </div>
        </div>

        {/* Band Power & Multi-Model Consensus */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Absolute Band Power Profile (Mean µV²)</h2>
            <table className="mt-2 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-1.5">Band</th>
                  <th className="py-1.5">Range</th>
                  <th className="py-1.5 text-right">Mean Power</th>
                </tr>
              </thead>
              <tbody>
                {(s.band_summary || []).map((b) => (
                  <tr key={b.band_key} className="border-b border-slate-100">
                    <td className="py-1.5 font-medium text-slate-800">{b.band}</td>
                    <td className="py-1.5 font-mono text-slate-500">{b.freq_range}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-900">{b.mean_power}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900">Six-Model Consensus Matrix</h2>
            <table className="mt-2 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-1.5">Classifier</th>
                  <th className="py-1.5">Call</th>
                  <th className="py-1.5 text-right">P(Bipolar)</th>
                </tr>
              </thead>
              <tbody>
                {consensus.map((c) => (
                  <tr key={c.model_key} className="border-b border-slate-100">
                    <td className="py-1.5 font-medium text-slate-800">{c.model_name}</td>
                    <td className="py-1.5 text-slate-600">{c.predicted_label}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-900">
                      {(c.bipolar_probability * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SHAP Drivers */}
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-slate-900">Top Explainable AI (SHAP) Feature Attributions</h2>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {shapTop.slice(0, 8).map((item) => (
              <div key={item.feature} className="flex items-center justify-between rounded border border-slate-200 px-3 py-1.5 text-xs">
                <span className="truncate font-mono text-[11px] text-slate-800">{item.feature}</span>
                <span className={`font-mono font-semibold ${item.shap_value >= 0 ? 'text-indigo-700' : 'text-emerald-700'}`}>
                  {item.shap_value >= 0 ? '+' : ''}
                  {item.shap_value.toFixed(4)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Supporting MDQ + Clinician Notes */}
        {(mdq || s.clinician_notes) && (
          <div className="mt-6 rounded-lg border border-slate-200 p-4 text-xs">
            {mdq && (
              <div className="mb-2">
                <strong className="text-slate-800">Supporting MDQ Assessment:</strong>{' '}
                <span className="text-slate-700">
                  {mdq.symptom_count}/13 symptoms • {mdq.interpretation}
                </span>
              </div>
            )}
            {s.clinician_notes && (
              <div>
                <strong className="text-slate-800">Clinician Review Notes:</strong>{' '}
                <span className="text-slate-700">{s.clinician_notes}</span>
              </div>
            )}
          </div>
        )}

        {/* Research Disclaimer */}
        <div className="mt-8 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500">
          <strong>Clinical & Research Disclaimer:</strong> MindCare AI is an interpretable, research-oriented screening
          prototype trained on the BRMH resting-state QEEG dataset. Model probabilities, SHAP attributions, and MDQ
          scores are intended strictly to support preliminary assessment and encourage consultation with a qualified
          psychiatrist or neurologist. They do not constitute a standalone medical diagnosis.
        </div>
      </div>
    </div>
  );
}
