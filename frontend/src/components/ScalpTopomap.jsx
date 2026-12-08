import React, { useState } from 'react';

// Standard 10-20 International System schematic coordinates within 320x320 SVG space
const ELECTRODE_COORDS = {
  FP1: [122, 58],
  FP2: [198, 58],
  F7: [68, 100],
  F3: [115, 102],
  Fz: [160, 100],
  F4: [205, 102],
  F8: [252, 100],
  T3: [46, 160],
  C3: [104, 160],
  Cz: [160, 160],
  C4: [216, 160],
  T4: [274, 160],
  T5: [68, 222],
  P3: [115, 220],
  Pz: [160, 222],
  P4: [205, 220],
  T6: [252, 222],
  O1: [122, 266],
  O2: [198, 266],
};

function interpolateColor(val, min, max, mode) {
  if (mode === 'diff') {
    const absMax = Math.max(Math.abs(min), Math.abs(max), 0.1);
    const norm = Math.max(-1, Math.min(1, val / absMax));
    if (norm >= 0) {
      // Warm amber/crimson for higher Bipolar power
      const r = 190;
      const g = Math.round(240 - norm * 175);
      const b = Math.round(235 - norm * 180);
      return `rgb(${r}, ${g}, ${b})`;
    }
    // Cool clinical teal/blue for lower Bipolar power
    const a = Math.abs(norm);
    const r = Math.round(235 - a * 200);
    const g = Math.round(244 - a * 120);
    const b = Math.round(248 - a * 40);
    return `rgb(${r}, ${g}, ${b})`;
  }

  const span = Math.max(max - min, 0.001);
  const t = Math.max(0, Math.min(1, (val - min) / span));
  // Teal sequential ramp
  const r = Math.round(240 - t * 225);
  const g = Math.round(249 - t * 131);
  const b = Math.round(247 - t * 137);
  return `rgb(${r}, ${g}, ${b})`;
}

export default function ScalpTopomap({ channelRows = [], mode = 'bipolar', sampleValues = null, title }) {
  const [hovered, setHovered] = useState(null);

  const valuesMap = {};
  channelRows.forEach((row) => {
    if (mode === 'sample' && sampleValues) {
      valuesMap[row.electrode] = sampleValues[row.electrode] ?? 0;
    } else if (mode === 'healthy') {
      valuesMap[row.electrode] = row.healthy_mean;
    } else if (mode === 'diff') {
      valuesMap[row.electrode] = row.diff;
    } else {
      valuesMap[row.electrode] = row.bipolar_mean;
    }
  });

  const vals = Object.values(valuesMap);
  const minVal = vals.length ? Math.min(...vals) : 0;
  const maxVal = vals.length ? Math.max(...vals) : 1;

  const activeRow = hovered ? channelRows.find((r) => r.electrode === hovered) : null;

  return (
    <div className="flex flex-col items-center">
      {title && <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</div>}
      <svg viewBox="0 0 320 320" className="w-full max-w-[290px] select-none">
        {/* Ears */}
        <ellipse cx="32" cy="160" rx="10" ry="26" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <ellipse cx="288" cy="160" rx="10" ry="26" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        {/* Nose */}
        <path d="M 146 32 L 160 12 L 174 32" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" />
        {/* Head Outline */}
        <circle cx="160" cy="162" r="128" fill="#ffffff" stroke="#94a3b8" strokeWidth="2.2" />
        {/* Reference crosshairs */}
        <line x1="160" y1="36" x2="160" y2="288" stroke="#f1f5f9" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="34" y1="162" x2="286" y2="162" stroke="#f1f5f9" strokeWidth="1.2" strokeDasharray="4 4" />

        {Object.entries(ELECTRODE_COORDS).map(([elec, [cx, cy]]) => {
          const val = valuesMap[elec] ?? 0;
          const fill = interpolateColor(val, minVal, maxVal, mode);
          const isHovered = hovered === elec;
          const rowMeta = channelRows.find((r) => r.electrode === elec);
          const isSig = rowMeta?.significant && mode === 'diff';

          return (
            <g
              key={elec}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(elec)}
              onMouseLeave={() => setHovered(null)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 20 : 17}
                fill={fill}
                stroke={isSig ? '#be123c' : isHovered ? '#0f172a' : '#64748b'}
                strokeWidth={isSig ? 2.4 : isHovered ? 2 : 1.2}
              />
              <text
                x={cx}
                y={cy - 1}
                textAnchor="middle"
                className="fill-slate-900 font-mono text-[9px] font-semibold"
              >
                {elec}
              </text>
              <text
                x={cx}
                y={cy + 9}
                textAnchor="middle"
                className="fill-slate-700 font-mono text-[8px]"
              >
                {val > 0 && mode === 'diff' ? `+${val.toFixed(1)}` : val.toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {activeRow ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono font-semibold text-slate-900">{activeRow.electrode}</span>
              <span className="ml-1.5 text-slate-500">({activeRow.region})</span>
            </div>
            <div className="font-mono text-[11px]">
              BP: <span className="font-semibold text-amber-700">{activeRow.bipolar_mean}</span> | HC:{' '}
              <span className="font-semibold text-blue-700">{activeRow.healthy_mean}</span> | p={activeRow.p_value}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">Hover any 10-20 electrode node to inspect regional band power and Welch t-test stats.</span>
        )}
      </div>
    </div>
  );
}
