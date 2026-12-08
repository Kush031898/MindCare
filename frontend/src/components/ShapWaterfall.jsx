import React from 'react';

export default function ShapWaterfall({ contributions = [], baseValue = 0 }) {
  if (!contributions.length) {
    return <div className="py-8 text-center text-sm text-slate-400">Run a screening to generate local SHAP attributions.</div>;
  }

  const maxAbs = Math.max(...contributions.map((c) => Math.abs(c.shap_value)), 0.01);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Prior Base Value: <strong className="font-mono text-slate-800">{baseValue.toFixed(4)}</strong>
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-teal-700" /> Supports Control
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-600" /> Elevates Bipolar Risk
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {contributions.map((item) => {
          const isPos = item.shap_value >= 0;
          const pct = Math.min(100, (Math.abs(item.shap_value) / maxAbs) * 100);
          return (
            <div key={item.feature} className="grid grid-cols-12 items-center gap-2 rounded-md border border-slate-100 bg-slate-50/60 px-2.5 py-1.5 text-xs">
              <div className="col-span-5 truncate font-mono text-[11px] font-medium text-slate-800" title={item.feature}>
                {item.feature}
              </div>
              <div className="col-span-2 text-right font-mono text-[11px] text-slate-500">
                {item.raw_value !== null && item.raw_value !== undefined ? item.raw_value.toFixed(2) : '—'}
              </div>
              <div className="col-span-3 flex items-center">
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${isPos ? 'bg-amber-600' : 'bg-teal-700'}`}
                  />
                </div>
              </div>
              <div
                className={`col-span-2 text-right font-mono text-[11px] font-semibold ${
                  isPos ? 'text-amber-700' : 'text-teal-700'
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
