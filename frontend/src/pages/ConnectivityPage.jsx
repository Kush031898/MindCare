import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import CoherenceHeatmap from '../components/CoherenceHeatmap';

const BANDS = [
  { key: 'A.delta', label: 'Delta' },
  { key: 'B.theta', label: 'Theta' },
  { key: 'C.alpha', label: 'Alpha' },
  { key: 'D.beta', label: 'Beta' },
  { key: 'E.highbeta', label: 'High Beta' },
  { key: 'F.gamma', label: 'Gamma' },
];

export default function ConnectivityPage() {
  const [band, setBand] = useState('C.alpha');
  const [matrixMode, setMatrixMode] = useState('diff');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .coherence(band)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load coherence matrix.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [band]);

  const activeMatrix =
    matrixMode === 'bipolar'
      ? data?.bipolar_matrix
      : matrixMode === 'healthy'
      ? data?.healthy_matrix
      : data?.difference_matrix;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Functional Connectivity (COH) Heatmaps</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            19×19 inter-electrode coherence matrices (171 unique electrode pairs per frequency band).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BANDS.map((b) => (
            <button
              key={b.key}
              onClick={() => setBand(b.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                band === b.key
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {data?.band_label} Coherence Matrix ({data?.freq_range})
              </h2>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {[
                { id: 'diff', label: 'Difference (BP − HC)' },
                { id: 'bipolar', label: 'Bipolar Mean' },
                { id: 'healthy', label: 'Healthy Mean' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMatrixMode(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    matrixMode === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">{error}</div>
          ) : loading ? (
            <div className="py-24 text-center text-xs text-slate-400">Building 19×19 coherence matrix...</div>
          ) : (
            <CoherenceHeatmap electrodes={data?.electrodes || []} matrix={activeMatrix || []} mode={matrixMode} />
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <h2 className="text-sm font-semibold text-slate-900">Top Shifted Connectivity Pairs (by |Cohen's d|)</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Strongest hyper-connected and hypo-connected electrode pairs in Bipolar Disorder vs Healthy Controls.
          </p>
          <div className="mt-3 max-h-[540px] overflow-y-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2">Pair</th>
                  <th className="py-2">Shift</th>
                  <th className="py-2 text-right">Δ COH</th>
                  <th className="py-2 text-right">d</th>
                  <th className="py-2 text-right">p</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.top_edges || []).map((edge) => (
                  <tr key={edge.pair}>
                    <td className="py-2">
                      <div className="font-mono font-semibold text-slate-900">{edge.pair}</div>
                      <div className="text-[10px] text-slate-400">{edge.regions}</div>
                    </td>
                    <td className="py-2">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          edge.diff > 0 ? 'bg-rose-50 text-rose-700' : 'bg-teal-50 text-teal-700'
                        }`}
                      >
                        {edge.direction}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono font-semibold">
                      {edge.diff > 0 ? `+${edge.diff}` : edge.diff}
                    </td>
                    <td className="py-2 text-right font-mono">{edge.cohen_d}</td>
                    <td className="py-2 text-right font-mono text-slate-500">{edge.p_value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
