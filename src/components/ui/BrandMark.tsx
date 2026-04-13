interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BitFlex mascot: monitor-bot with clear flexing arms.
 */
export function BrandMark({ size = 40, className }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Flexing"
      suppressHydrationWarning
    >
      {/* Left arm */}
      <path
        d="M 21 58 C 16 56, 13 51, 14 46 C 16 41, 20 38, 25 39 C 29 40, 31 44, 31 48 C 31 53, 27 57, 21 58 Z"
        fill="#a78bfa"
        stroke="#000"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M 25 46 C 18 43, 12 36, 10 30 C 9 26, 11 23, 15 22 C 19 21, 23 23, 25 27 C 27 31, 28 38, 27 43"
        fill="none"
        stroke="#000"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="11" y="19" width="10" height="8" rx="4" fill="#a78bfa" stroke="#000" strokeWidth="3" />

      {/* Right arm */}
      <g transform="translate(100 0) scale(-1 1)">
        <path
          d="M 21 58 C 16 56, 13 51, 14 46 C 16 41, 20 38, 25 39 C 29 40, 31 44, 31 48 C 31 53, 27 57, 21 58 Z"
          fill="#a78bfa"
          stroke="#000"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M 25 46 C 18 43, 12 36, 10 30 C 9 26, 11 23, 15 22 C 19 21, 23 23, 25 27 C 27 31, 28 38, 27 43"
          fill="none"
          stroke="#000"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="11" y="19" width="10" height="8" rx="4" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      </g>

      {/* Antennas */}
      <path d="M 33 24 C 33 17, 31 13, 28 10" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" />
      <circle cx="27" cy="9" r="4" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <path d="M 67 24 C 67 17, 69 13, 72 10" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" />
      <circle cx="73" cy="9" r="4" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <line x1="50" y1="20" x2="50" y2="14" stroke="#000" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="12" r="3" fill="#4dd0e1" stroke="#000" strokeWidth="2.5" />

      {/* Body */}
      <rect x="24" y="24" width="52" height="50" rx="9" fill="#a78bfa" stroke="#000" strokeWidth="4" />

      {/* Screen */}
      <rect x="33" y="33" width="34" height="30" rx="4" fill="#5ad4e4" stroke="#000" strokeWidth="3" />
      <line x1="35" y1="44" x2="65" y2="44" stroke="#35b8c7" strokeWidth="1.5" />
      <line x1="35" y1="55" x2="65" y2="55" stroke="#35b8c7" strokeWidth="1.5" />

      {/* Eye */}
      <circle cx="50" cy="48" r="7" fill="#000" />
      <circle cx="53" cy="45" r="2" fill="#fff" />

      {/* Legs and feet */}
      <rect x="34" y="74" width="10" height="11" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <rect x="56" y="74" width="10" height="11" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <rect x="30" y="84" width="16" height="6" fill="#000" />
      <rect x="54" y="84" width="16" height="6" fill="#000" />
    </svg>
  );
}
