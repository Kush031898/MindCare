import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ComposedChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

export default function FeaturePcaPage() {
  const [task, setTask] = useState('bipolar_vs_healthy');
  const [eegOnly, setEegOnly] = useState(false);
  const [topK, setTopK] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .pca(task, eegOnly, topK)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to compute PCA analysis.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [task, eegOnly, topK]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Computing ANOVA F-scores, MI, and PCA...</div>;
  }
  if (!data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">
        {error || 'Unable to load PCA results.'}
      </div>
    );
  }

  const posPts = data.pca_scatter.filter((p) => p.target === 1);
  const negPts = data.pca_scatter.filter((p) => p.target === 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Feature Engineering & PCA Dimensionality Reduction</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            SelectKBest (ANOVA F-test & Mutual Information) paired with Principal Component Analysis across {data.total_input_features} features.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={task}
            onChange={(e) => setTask(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="bipolar_vs_healthy">Bipolar vs Healthy</option>
            <option value="bipolar_vs_depression">Bipolar vs Depression</option>
            <option value="bipolar_vs_all">Bipolar vs All</option>
          </select>

          <select
            value={topK}
            onChange={(e) => setTopK(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            {[15, 30, 45, 60].map((k) => (
              <option key={k} value={k}>
                Top-{k} Features
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input type="checkbox" checked={eegOnly} onChange={(e) => setEegOnly(e.target.checked)} />
            EEG-only
          </label>
        </div>
      </div>

      {/* Selected Breakdown */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">Selected Feature Subset</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">{data.selected_k}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">Spectral Power Features</div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-700">{data.selected_breakdown.AB}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">Connectivity Features</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sky-700">{data.selected_breakdown.COH}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">Demographic Features</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700">{data.selected_breakdown.Demographic}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2D PCA Scatter */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900">2D PCA Projection (PC1 vs PC2)</h2>
          <p className="text-[11px] text-slate-500">
            {data.class_names[1]} vs {data.class_names[0]} across Top-{data.selected_k} features
          </p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="pc1" name="PC1" tick={{ fontSize: 11 }} />
                <YAxis type="number" dataKey="pc2" name="PC2" tick={{ fontSize: 11 }} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Scatter name={data.class_names[0]} data={negPts} fill="#0284c7" fillOpacity={0.75} />
                <Scatter name={data.class_names[1]} data={posPts} fill="#4f46e5" fillOpacity={0.85} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scree Plot */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900">PCA Explained Variance Scree & Cumulative Curve</h2>
          <p className="text-[11px] text-slate-500">Individual component variance (%) and cumulative retention (%)</p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.scree}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="component" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="variance_pct" name="Component Variance (%)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Line type="monotone" dataKey="cumulative_pct" name="Cumulative (%)" stroke="#d97706" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Ranked Features Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900">Top Selected EEG & Demographic Features (ANOVA F & Mutual Information)</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2">#</th>
                <th className="py-2">Feature</th>
                <th className="py-2">Modality</th>
                <th className="py-2 text-right">ANOVA F-Score</th>
                <th className="py-2 text-right">p-value</th>
                <th className="py-2 text-right">Mutual Info</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.top_features.slice(0, 20).map((f, idx) => (
                <tr key={f.feature}>
                  <td className="py-1.5 font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-1.5 font-mono font-semibold text-slate-900">{f.feature}</td>
                  <td className="py-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                      {f.type}
                    </span>
                  </td>
                  <td className="py-1.5 text-right font-mono font-semibold text-indigo-700">{f.f_score}</td>
                  <td className="py-1.5 text-right font-mono text-slate-500">{f.p_value}</td>
                  <td className="py-1.5 text-right font-mono">{f.mi_score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
