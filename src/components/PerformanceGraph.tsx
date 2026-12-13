import React from 'react';
import type { WpmSample } from '../types/game';

interface PerformanceGraphProps {
  samples: WpmSample[];
  title?: string;
  height?: number;
}

export const PerformanceGraph: React.FC<PerformanceGraphProps> = ({
  samples,
  title = 'Speed & Accuracy Telemetry',
  height = 148,
}) => {
  if (!samples || samples.length < 2) {
    return (
      <div className="bg-[#17191D] border border-white/10 rounded p-4 text-xs text-[#A5A9B0] flex items-center justify-between">
        <span>{title}</span>
        <span className="font-mono text-white/60">Complete a longer run to plot live telemetry.</span>
      </div>
    );
  }

  const width = 560;
  const padL = 38;
  const padR = 38;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxWpm = Math.max(60, Math.ceil(Math.max(...samples.map((s) => s.wpm)) / 10) * 10);
  const maxSec = Math.max(1, samples[samples.length - 1].sec);

  const xFor = (sec: number, idx: number) => {
    if (maxSec <= 0) return padL + (idx / Math.max(1, samples.length - 1)) * innerW;
    return padL + (sec / maxSec) * innerW;
  };
  const yForWpm = (wpm: number) => padT + innerH - (Math.min(maxWpm, Math.max(0, wpm)) / maxWpm) * innerH;
  const yForAcc = (acc: number) => padT + innerH - (Math.min(100, Math.max(50, acc) - 50) / 50) * innerH;

  const wpmPoints = samples.map((s, i) => `${xFor(s.sec, i).toFixed(1)},${yForWpm(s.wpm).toFixed(1)}`).join(' ');
  const accPoints = samples.map((s, i) => `${xFor(s.sec, i).toFixed(1)},${yForAcc(s.accuracy).toFixed(1)}`).join(' ');

  const areaPoints = `${padL},${padT + innerH} ${wpmPoints} ${xFor(samples[samples.length - 1].sec, samples.length - 1).toFixed(1)},${padT + innerH}`;

  return (
    <div className="bg-[#17191D] border border-white/10 rounded p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] uppercase tracking-[0.14em] text-[#A5A9B0] font-semibold">
          {title}
        </span>
        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-[#FF6B2C]">
            <span className="w-2.5 h-0.5 bg-[#FF6B2C] inline-block" />
            WPM
          </span>
          <span className="flex items-center gap-1.5 text-[#35B779]">
            <span className="w-2.5 h-0.5 bg-[#35B779] inline-block" />
            Accuracy %
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={title}
      >
        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          const wpmTick = Math.round(maxWpm * t);
          const accTick = Math.round(50 + 50 * t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#A5A9B0" fontSize="9" fontFamily="monospace">
                {wpmTick}
              </text>
              <text x={width - padR + 6} y={y + 3} textAnchor="start" fill="#35B779" fontSize="9" fontFamily="monospace">
                {accTick}%
              </text>
            </g>
          );
        })}

        {/* Area under WPM curve */}
        <polygon points={areaPoints} fill="rgba(255,107,44,0.14)" />

        {/* Accuracy dashed curve */}
        <polyline
          fill="none"
          stroke="#35B779"
          strokeWidth="1.75"
          strokeDasharray="4 3"
          points={accPoints}
        />

        {/* WPM primary line */}
        <polyline
          fill="none"
          stroke="#FF6B2C"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={wpmPoints}
        />

        {/* Data dots */}
        {samples.map((s, i) => (
          <circle
            key={`${s.sec}-${i}`}
            cx={xFor(s.sec, i)}
            cy={yForWpm(s.wpm)}
            r="2.6"
            fill="#FFFFFF"
            stroke="#FF6B2C"
            strokeWidth="1.5"
          />
        ))}

        {/* X axis labels */}
        <text x={padL} y={height - 6} fill="#A5A9B0" fontSize="9" fontFamily="monospace">
          0s
        </text>
        <text x={padL + innerW / 2} y={height - 6} textAnchor="middle" fill="#A5A9B0" fontSize="9" fontFamily="monospace">
          {Math.round(maxSec / 2)}s
        </text>
        <text x={width - padR} y={height - 6} textAnchor="end" fill="#A5A9B0" fontSize="9" fontFamily="monospace">
          {Math.round(maxSec)}s
        </text>
      </svg>
    </div>
  );
};
