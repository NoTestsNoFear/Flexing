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

      {/* Left flex arm — exaggerated comic bicep + curled forearm + fist */}
      <ellipse cx="26" cy="38" rx="12.5" ry="10" fill="#a78bfa" stroke="#000" strokeWidth="3" />
      <path
        d="M 28 38
           C 22 34, 16 29, 12 22
           C 9 16, 10 10, 15 8
           C 20 6, 26 8, 29 13
           C 32 19, 32 28, 30 35
           C 29 37, 28 38, 28 38 Z"
        fill="#a78bfa"
        stroke="#000"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="8" r="5.1" fill="#a78bfa" stroke="#000" strokeWidth="2.5" />
      <path d="M 21 34 C 25 36, 28 35, 30 32" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" />

      {/* Right flex arm — mirrored from left */}
      <g transform="translate(100 0) scale(-1 1)">
        <ellipse cx="26" cy="38" rx="12.5" ry="10" fill="#a78bfa" stroke="#000" strokeWidth="3" />
        <path
          d="M 28 38
             C 22 34, 16 29, 12 22
             C 9 16, 10 10, 15 8
             C 20 6, 26 8, 29 13
             C 32 19, 32 28, 30 35
             C 29 37, 28 38, 28 38 Z"
          fill="#a78bfa"
          stroke="#000"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="8" r="5.1" fill="#a78bfa" stroke="#000" strokeWidth="2.5" />
        <path d="M 21 34 C 25 36, 28 35, 30 32" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" />
      </g>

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
