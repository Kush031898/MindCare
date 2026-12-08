import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';

export default function EdaPage() {
  const [eda, setEda] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.eda().then(setEda).catch((err) => setError(err.message || 'Failed to load EDA summary.'));
  }, []);

  if (error) {
    return <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">{error}</div>;
  }
  if (!eda) {
    return <div className="py-16 text-center text-sm text-slate-500">Running dataset audit & EDA...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Dataset Engineering & Exploratory Data Analysis</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          BRMH Quantitative EEG Psychiatric Disorders Dataset • Cleaning, missingness audit, and demographic balance.
        </p>
      </div>

      {/* Audit Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">Total EEG Records</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">{eda.total_records}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">AB Band Features</div>
          <div className="mt-1 font-mono text-2xl font-bold text-teal-700">{eda.ab_feature_count}</div>
          <div className="text-[10px] text-slate-400">6 bands × 19 channels</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">COH Features</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700">{eda.coh_feature_count}</div>
          <div className="text-[10px] text-slate-400">6 bands × 171 pairs</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">Demographics</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">{eda.demographic_feature_count}</div>
          <div className="text-[10px] text-slate-400">Sex, Age, Education, IQ</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">Dropped Empty Cols</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700">{eda.dropped_unnamed_columns.length}</div>
          <div className="truncate font-mono text-[10px] text-slate-400">{eda.dropped_unnamed_columns.join(', ')}</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Disorder Cohort Distribution (n = {eda.total_records})</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.disorder_distribution} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="disorder" width={170} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Participants" fill="#0f766e" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Age Distribution: Bipolar vs Healthy Controls</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.age_histogram}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Bipolar" name="Bipolar Disorder" fill="#b45309" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Healthy" name="Healthy Control" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Demographic Table + Missingness */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <h2 className="text-sm font-semibold text-slate-900">Key Clinical Cohort Demographics</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2">Cohort</th>
                  <th className="py-2 text-right">n</th>
                  <th className="py-2 text-right">Sex (M / F)</th>
                  <th className="py-2 text-right">Age (Mean ± SD)</th>
                  <th className="py-2 text-right">Education (yrs)</th>
                  <th className="py-2 text-right">IQ Mean</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eda.demographic_summary.map((d) => (
                  <tr key={d.group}>
                    <td className="py-2 font-semibold text-slate-900">{d.group}</td>
                    <td className="py-2 text-right font-mono">{d.n}</td>
                    <td className="py-2 text-right font-mono">
                      {d.male_count} / {d.female_count}
                    </td>
                    <td className="py-2 text-right font-mono">
                      {d.age_mean} ± {d.age_std}
                    </td>
                    <td className="py-2 text-right font-mono">{d.education_mean}</td>
                    <td className="py-2 text-right font-mono">{d.iq_mean}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-slate-900">Missing Values Audit (Median Imputed)</h2>
          <div className="mt-3 space-y-2 text-xs">
            {eda.missing_columns.length === 0 ? (
              <div className="text-slate-500">No missing values detected in usable columns.</div>
            ) : (
              eda.missing_columns.map((m) => (
                <div key={m.column} className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-3 py-2">
                  <span className="font-mono font-medium text-slate-800">{m.column}</span>
                  <span className="font-mono text-slate-600">
                    {m.missing_count} ({m.missing_pct}%)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
