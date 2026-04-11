interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BitFlex — the Flexing brand mascot.
 *
 * A chunky retro CRT/monitor character with a single glowing cyclops eye
 * and two flexed bicep arms. Combines the idea of "digital" (the monitor)
 * with "flexing" (the muscle arms). Bold black outlines, punk-zine aesthetic.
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
    >
      {/* Antenna */}
      <line x1="50" y1="14" x2="50" y2="22" stroke="#000" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="11" r="3.5" fill="#22d3ee" stroke="#000" strokeWidth="2.5" />

      {/* Left flex arm — bicep + fist */}
      <path
        d="M 24 42
           C 8 42, 4 28, 10 18
           C 14 10, 24 10, 28 18
           C 27 25, 26 34, 25 42 Z"
        fill="#a78bfa"
        stroke="#000"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="15" r="4.5" fill="#a78bfa" stroke="#000" strokeWidth="2.5" />

      {/* Right flex arm — bicep + fist */}
      <path
        d="M 76 42
           C 92 42, 96 28, 90 18
           C 86 10, 76 10, 72 18
           C 73 25, 74 34, 75 42 Z"
        fill="#a78bfa"
        stroke="#000"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="88" cy="15" r="4.5" fill="#a78bfa" stroke="#000" strokeWidth="2.5" />

      {/* CRT body */}
      <rect x="22" y="26" width="56" height="46" rx="7" fill="#a78bfa" stroke="#000" strokeWidth="3.5" />

      {/* Screen */}
      <rect x="30" y="34" width="40" height="30" rx="3" fill="#22d3ee" stroke="#000" strokeWidth="2.5" />

      {/* Scanlines */}
      <line x1="32" y1="42" x2="68" y2="42" stroke="#000" strokeWidth="1" opacity="0.25" />
      <line x1="32" y1="56" x2="68" y2="56" stroke="#000" strokeWidth="1" opacity="0.25" />

      {/* Cyclops eye */}
      <circle cx="50" cy="49" r="7.5" fill="#000" />
      <circle cx="52.5" cy="46.5" r="2.2" fill="#fff" />

      {/* Legs */}
      <rect x="32" y="72" width="11" height="13" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <rect x="57" y="72" width="11" height="13" fill="#a78bfa" stroke="#000" strokeWidth="3" />

      {/* Feet */}
      <rect x="28" y="83" width="19" height="6" rx="2" fill="#000" />
      <rect x="53" y="83" width="19" height="6" rx="2" fill="#000" />
    </svg>
  );
}
