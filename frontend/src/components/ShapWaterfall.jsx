import React from 'react';

export default function ShapWaterfall({ contributions = [], baseValue = 0 }) {
  if (!contributions.length) {
    return <div className="py-8 text-center text-sm text-slate-400">Run a screening to generate local factor attributions.</div>;
  }

  const maxAbs = Math.max(...contributions.map((c) => Math.abs(c.shap_value)), 0.01);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Prior Base Value: <strong className="font-mono text-slate-800">{baseValue.toFixed(4)}</strong>
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" /> Supports Control
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-600" /> Elevates Bipolar Risk
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {contributions.map((item) => {
          const isPos = item.shap_value >= 0;
          const pct = Math.min(100, (Math.abs(item.shap_value) / maxAbs) * 100);
          return (
            <div key={item.feature} className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
              <div className="col-span-5 truncate font-mono text-[11px] font-medium text-slate-800" title={item.feature}>
                {item.feature}
              </div>
              <div className="col-span-2 text-right font-mono text-[11px] text-slate-500">
                {item.raw_value !== null && item.raw_value !== undefined ? item.raw_value.toFixed(2) : '—'}
              </div>
              <div className="col-span-3 flex items-center">
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${isPos ? 'bg-indigo-600' : 'bg-emerald-600'}`}
                  />
                </div>
              </div>
              <div
                className={`col-span-2 text-right font-mono text-[11px] font-semibold ${
                  isPos ? 'text-indigo-700' : 'text-emerald-700'
                }`}
              >
                {isPos ? '+' : ''}
                {item.shap_value.toFixed(4)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
