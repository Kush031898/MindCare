import React, { useState } from 'react';

function cellColor(val, mode) {
  if (mode === 'diff') {
    const norm = Math.max(-1, Math.min(1, val / 12));
    if (norm >= 0) {
      return `rgba(190, 18, 60, ${0.1 + norm * 0.75})`;
    }
    return `rgba(15, 118, 110, ${0.1 + Math.abs(norm) * 0.75})`;
  }
  const t = Math.max(0, Math.min(1, val / 100));
  return `rgba(15, 118, 110, ${0.06 + t * 0.85})`;
}

export default function CoherenceHeatmap({ electrodes = [], matrix = [], mode = 'bipolar' }) {
  const [hoveredCell, setHoveredCell] = useState(null);

  if (!electrodes.length || !matrix.length) {
    return <div className="py-12 text-center text-sm text-slate-400">No coherence matrix loaded.</div>;
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <div className="inline-block min-w-[540px]">
          {/* Header Row */}
          <div className="mb-1 flex pl-10">
            {electrodes.map((elec) => (
              <div
                key={elec}
                className="w-7 text-center font-mono text-[10px] font-medium text-slate-500"
              >
                {elec}
              </div>
            ))}
          </div>

          {matrix.map((row, i) => (
            <div key={electrodes[i]} className="flex items-center">
              <div className="w-10 pr-2 text-right font-mono text-[10px] font-medium text-slate-600">
                {electrodes[i]}
              </div>
              {row.map((val, j) => {
                const isDiag = i === j;
                const isSel = hoveredCell && hoveredCell.i === i && hoveredCell.j === j;
                return (
                  <div
                    key={`${i}-${j}`}
                    onMouseEnter={() => setHoveredCell({ i, j, e1: electrodes[i], e2: electrodes[j], val })}
                    onMouseLeave={() => setHoveredCell(null)}
                    style={{
                      backgroundColor: isDiag ? '#f1f5f9' : cellColor(val, mode),
                    }}
                    className={`flex h-7 w-7 cursor-crosshair items-center justify-center border border-white/60 font-mono text-[9px] transition-transform ${
                      isSel ? 'z-10 scale-110 ring-2 ring-slate-900' : ''
                    } ${!isDiag && Math.abs(val) > (mode === 'diff' ? 6 : 65) ? 'text-white font-semibold' : 'text-slate-700'}`}
                  >
                    {isDiag ? '—' : mode === 'diff' && val > 0 ? `+${Math.round(val)}` : Math.round(val)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
        {hoveredCell ? (
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-slate-900">
              {hoveredCell.e1} ↔ {hoveredCell.e2}
            </span>
            <span className="text-slate-600">
              {mode === 'diff' ? 'Δ Coherence (Bipolar − Healthy):' : 'Coherence:'}{' '}
              <strong className="font-mono text-slate-900">
                {mode === 'diff' && Number(hoveredCell.val ?? 0) > 0
                  ? `+${Number(hoveredCell.val ?? 0).toFixed(2)}`
                  : Number(hoveredCell.val ?? 0).toFixed(2)}
              </strong>
            </span>
          </div>
        ) : (
          <span className="text-slate-400">Hover any matrix cell to inspect inter-electrode coherence coupling.</span>
        )}
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          {mode === 'diff' ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal-700" /> Hypo-connected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-700" /> Hyper-connected
              </span>
            </>
          ) : (
            <span>Scale: 0 (low coupling) → 100 (high synchrony)</span>
          )}
        </div>
      </div>
    </div>
  );
}
