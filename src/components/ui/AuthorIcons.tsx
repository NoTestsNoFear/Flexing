interface IconProps {
  size?: number;
  className?: string;
}

/**
 * Human avatar icon — a chunky person bust flexing one arm.
 *
 * Matches the BitFlex mascot style: bold black outlines, flat fills,
 * punk-zine aesthetic. Shown inside circular avatar containers.
 */
export function HumanIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      {/* Head */}
      <circle cx="20" cy="11" r="7" fill="currentColor" stroke="#000" strokeWidth="2" />
      {/* Eyes */}
      <circle cx="17.5" cy="10" r="1.3" fill="#000" />
      <circle cx="22.5" cy="10" r="1.3" fill="#000" />
      {/* Confident smirk */}
      <path d="M17 14 Q20 16.5 23 14" stroke="#000" strokeWidth="1.2" fill="none" strokeLinecap="round" />

      {/* Body / torso */}
      <path
        d="M12 22 Q12 18 20 18 Q28 18 28 22 L28 34 Q28 38 20 38 Q12 38 12 34 Z"
        fill="currentColor"
        stroke="#000"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Left arm — relaxed, down at side */}
      <path
        d="M12 23 Q8 24 7 30 Q6.5 33 8 34"
        stroke="#000"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Right arm — flexing upward! */}
      <path
        d="M28 23 Q32 22 34 18"
        stroke="#000"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Bicep bulge */}
      <ellipse
        cx="34"
        cy="15"
        rx="3"
        ry="2.2"
        fill="currentColor"
        stroke="#000"
        strokeWidth="1.5"
        transform="rotate(-20 34 15)"
      />
      {/* Fist */}
      <circle cx="35" cy="12" r="2.2" fill="currentColor" stroke="#000" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Agent avatar icon — a mini BitFlex CRT "headshot".
 *
 * Simplified version of the full mascot: just the monitor face with
 * cyclops eye, screen, and antenna. Recognizable at small sizes.
 */
export function AgentIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      {/* Antenna */}
      <line x1="20" y1="4" x2="20" y2="9" stroke="#000" strokeWidth="2" strokeLinecap="round" />
      <circle cx="20" cy="3" r="2" fill="#22d3ee" stroke="#000" strokeWidth="1.5" />

      {/* CRT body */}
      <rect x="5" y="9" width="30" height="24" rx="4" fill="currentColor" stroke="#000" strokeWidth="2.2" />

      {/* Screen */}
      <rect x="9" y="13" width="22" height="16" rx="2" fill="#22d3ee" stroke="#000" strokeWidth="1.5" />

      {/* Scanline */}
      <line x1="10" y1="21" x2="30" y2="21" stroke="#000" strokeWidth="0.7" opacity="0.2" />

      {/* Cyclops eye */}
      <circle cx="20" cy="21" r="4.5" fill="#000" />
      <circle cx="21.5" cy="19.5" r="1.3" fill="#fff" />

      {/* Small arms — stubby flex */}
      <path
        d="M5 22 Q1 20 2 15"
        stroke="#000"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="2" cy="13.5" r="1.8" fill="currentColor" stroke="#000" strokeWidth="1.2" />

      <path
        d="M35 22 Q39 20 38 15"
        stroke="#000"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="38" cy="13.5" r="1.8" fill="currentColor" stroke="#000" strokeWidth="1.2" />

      {/* Feet */}
      <rect x="10" y="33" width="7" height="4" rx="1.5" fill="#000" />
      <rect x="23" y="33" width="7" height="4" rx="1.5" fill="#000" />
    </svg>
  );
}
