import React from 'react';
import type { CarDecalId } from '../types/game';

interface DecalPreviewBadgeProps {
  decalId: CarDecalId;
  baseColor?: string;
  size?: 'sm' | 'md' | 'lg';
  locked?: boolean;
}

export const DecalPreviewBadge: React.FC<DecalPreviewBadgeProps> = ({
  decalId,
  baseColor = '#2E333B',
  size = 'md',
  locked = false,
}) => {
  const dims =
    size === 'sm'
      ? 'w-11 h-7'
      : size === 'lg'
        ? 'w-full h-28'
        : 'w-20 h-12';

  return (
    <div
      className={`${dims} rounded border border-[#3A404A] overflow-hidden shrink-0 relative ${
        locked ? 'opacity-65 grayscale-[30%]' : ''
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 160 96"
        className="w-full h-full block"
        preserveAspectRatio="xMidYMid slice"
      >
        <rect width="160" height="96" fill={baseColor} />
        {/* Subtle metallic sheen */}
        <linearGradient id={`sheen-${decalId}-${size}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>

        {decalId === 'none' && (
          <line x1="16" y1="48" x2="144" y2="48" stroke="#A5A9B0" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="6 6" />
        )}

        {decalId === 'apex-twin-stripes' && (
          <>
            <rect x="0" y="25" width="160" height="5" fill="#FF6B2C" />
            <rect x="0" y="33" width="160" height="12" fill="#FFFFFF" />
            <rect x="0" y="51" width="160" height="12" fill="#FFFFFF" />
            <rect x="0" y="66" width="160" height="5" fill="#FF6B2C" />
          </>
        )}

        {decalId === 'checkered-flag' && (
          <g>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) =>
              [0, 1, 2, 3].map((r) => (
                <rect
                  key={`${c}-${r}`}
                  x={c * 16}
                  y={24 + r * 12}
                  width="16"
                  height="12"
                  fill={(c + r) % 2 === 0 ? '#F8FAFC' : '#17191D'}
                />
              ))
            )}
            <rect x="0" y="20" width="160" height="4" fill="#FF6B2C" />
            <rect x="0" y="72" width="160" height="4" fill="#FF6B2C" />
          </g>
        )}

        {decalId === 'monza-chevrons' && (
          <g>
            <polygon points="18,16 54,48 18,80 38,80 74,48 38,16" fill="#FF6B2C" />
            <polygon points="56,16 92,48 56,80 72,80 108,48 72,16" fill="#17191D" />
            <polygon points="90,16 126,48 90,80 102,80 138,48 102,16" fill="#FFFFFF" />
            <polygon points="116,16 152,48 116,80 132,80 164,48 132,16" fill="#FF6B2C" />
          </g>
        )}

        {decalId === 'gp-heritage' && (
          <g>
            <rect x="0" y="38" width="160" height="14" fill="#FFFFFF" />
            <rect x="0" y="52" width="160" height="6" fill="#D92B2B" />
            <circle cx="80" cy="48" r="28" fill="#FFFFFF" stroke="#17191D" strokeWidth="4" />
            <text
              x="80"
              y="56"
              textAnchor="middle"
              fill="#17191D"
              fontWeight="900"
              fontSize="26"
              fontFamily="sans-serif"
            >
              01
            </text>
          </g>
        )}

        {decalId === 'gold-telemetry' && (
          <g>
            <rect x="0" y="26" width="160" height="44" fill="#17191D" />
            <rect x="0" y="22" width="160" height="5" fill="#EAB308" />
            <rect x="0" y="45" width="160" height="6" fill="#FACC15" />
            <rect x="0" y="69" width="160" height="5" fill="#EAB308" />
            {[24, 52, 80, 108, 136].map((x) => (
              <g key={x}>
                <rect x={x} y="32" width="10" height="4" fill="#FACC15" opacity="0.85" />
                <rect x={x} y="60" width="10" height="4" fill="#FACC15" opacity="0.85" />
              </g>
            ))}
          </g>
        )}

        <rect width="160" height="96" fill={`url(#sheen-${decalId}-${size})`} />
      </svg>
    </div>
  );
};
