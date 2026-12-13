import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={compact ? 34 : 44}
        height={compact ? 34 : 44}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="44" height="44" rx="8" fill="#24272C" stroke="#3A3F47" strokeWidth="1.5" />
        {/* Motorsport angled apex chevrons */}
        <path d="M11 35L19 13H26.5L18.5 35H11Z" fill="#FFFFFF" />
        <path d="M23.5 35L31.5 13H38L30 35H23.5Z" fill="#FF6B2C" />
        <rect x="10" y="37" width="28" height="2.5" fill="#FF6B2C" />
      </svg>
      <div className="leading-none">
        <div className={`font-display font-extrabold italic tracking-wider text-white ${compact ? 'text-2xl' : 'text-4xl'}`}>
          TYPE <span className="text-[#FF6B2C]">RUSH</span>
        </div>
        {!compact && (
          <div className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#A5A9B0] mt-1">
            Type Fast · Race Hard · Win the Track
          </div>
        )}
      </div>
    </div>
  );
};
