import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import ScalpTopomap from '../components/ScalpTopomap';

export default function BandPowerPage() {
  const [data, setData] = useState(null);
  const [samples, setSamples] = useState([]);
  const [selectedBand, setSelectedBand] = useState('B.theta');
  const [selectedSample, setSelectedSample] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.bandPower(), api.samples()])
      .then(([bp, sm]) => {
        setData(bp);
        setSamples(sm.samples || []);
      })
      .catch((err) => setError(err.message || 'Failed to load band power analysis.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSampleChange(sid) {
    setSelectedSample(sid);
    setError('');
    try {
      const bp = await api.bandPower(sid);
      setData(bp);
    } catch (err) {
      setError(err.message || 'Failed to update sample topomap.');
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Computing 19-channel AB band power...</div>;
  }
  if (!data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">
        {error || 'Unable to load band power data.'}
      </div>
    );
  }

  const chRows = data.channel_comparisons[selectedBand] || [];
  const regRows = data.regional_summary[selectedBand] || [];
  const sampleBandElec = data.sample_profile?.electrodes_by_band?.[selectedBand] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Absolute Band Power (AB) Spectral Analysis</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            19-channel 10-20 scalp distribution across Delta, Theta, Alpha, Beta, High Beta, and Gamma bands.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSample}
            onChange={(e) => handleSampleChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            <option value="">Cohort Group Averages</option>
            {samples.map((s) => (
              <option key={s.sample_id} value={s.sample_id}>
                Overlay {s.sample_id} ({s.ground_truth})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Band Tabs */}
      <div className="flex flex-wrap gap-2">
        {data.bands.map((b) => (
          <button
            key={b.key}
            onClick={() => setSelectedBand(b.key)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
              selectedBand === b.key
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {b.label} <span className="ml-1 font-mono text-[10px] opacity-80">({b.range})</span>
          </button>
        ))}
      </div>

      {/* Topomaps */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ScalpTopomap channelRows={chRows} mode="bipolar" title="Bipolar Cohort Mean (µV²)" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ScalpTopomap channelRows={chRows} mode="healthy" title="Healthy Control Mean (µV²)" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {sampleBandElec ? (
            <ScalpTopomap
              channelRows={chRows}
              mode="sample"
              sampleValues={sampleBandElec}
              title={`Selected: ${data.sample_profile.sample_id} (${data.sample_profile.disorder})`}
            />
          ) : (
            <ScalpTopomap
              channelRows={chRows}
              mode="diff"
              title="Difference (Bipolar − Healthy, Red Ring = p < 0.05)"
            />
          )}
        </div>
      </div>

      {/* Regional Bar Chart + Whole-Band Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Cortical Region Comparison (Selected Band)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="bipolar_mean" name="Bipolar Disorder" fill="#b45309" radius={[4, 4, 0, 0]} />
                <Bar dataKey="healthy_mean" name="Healthy Control" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">All-Band Global Spectral Power</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.band_summary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="bipolar_mean" name="Bipolar Disorder" fill="#b45309" radius={[4, 4, 0, 0]} />
                <Bar dataKey="healthy_mean" name="Healthy Control" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Electrode Stats Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Channel-Level Welch t-Test & Effect Size (Cohen's d)</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2">Electrode</th>
                <th className="py-2">Region</th>
                <th className="py-2 text-right">Bipolar Mean ± SD</th>
                <th className="py-2 text-right">Healthy Mean ± SD</th>
                <th className="py-2 text-right">Diff</th>
                <th className="py-2 text-right">Cohen's d</th>
                <th className="py-2 text-right">p-value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {chRows.map((r) => (
                <tr key={r.electrode} className={r.significant ? 'bg-amber-50/40' : ''}>
                  <td className="py-2 font-mono font-semibold text-slate-900">{r.electrode}</td>
                  <td className="py-2 text-slate-600">{r.region}</td>
                  <td className="py-2 text-right font-mono text-slate-800">
                    {r.bipolar_mean} ± {r.bipolar_std}
                  </td>
                  <td className="py-2 text-right font-mono text-slate-800">
                    {r.healthy_mean} ± {r.healthy_std}
                  </td>
                  <td className={`py-2 text-right font-mono font-semibold ${r.diff >= 0 ? 'text-amber-700' : 'text-teal-700'}`}>
                    {r.diff >= 0 ? '+' : ''}
                    {r.diff}
                  </td>
                  <td className="py-2 text-right font-mono">{r.cohen_d}</td>
                  <td className={`py-2 text-right font-mono ${r.significant ? 'font-bold text-rose-700' : 'text-slate-500'}`}>
                    {r.p_value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
