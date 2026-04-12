interface ArmIconProps {
  size?: number;
  className?: string;
}

/**
 * Flexed muscular arm — upvote / positive reaction.
 *
 * A proper bicep curl: shoulder on the left, forearm rising to a
 * clenched fist at the top-right. The bicep is the star — a fat
 * bulging oval with bold black outlines. Matches the BitFlex mascot
 * style with chunky strokes and confident energy.
 */
export function MuscleArm({ size = 14, className }: ArmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      {/* Shoulder base */}
      <circle cx="5" cy="18" r="3" fill="currentColor" stroke="currentColor" strokeWidth="1" />

      {/* Upper arm */}
      <path
        d="M5 15 Q6 10 10 8"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />

      {/* Bicep — the big bulge */}
      <ellipse
        cx="12"
        cy="9"
        rx="5"
        ry="3.5"
        fill="currentColor"
        transform="rotate(-30 12 9)"
      />

      {/* Forearm going up to fist */}
      <path
        d="M14 7 Q16 4 18 3"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Fist */}
      <rect
        x="16"
        y="0.5"
        width="6"
        height="4.5"
        rx="2"
        fill="currentColor"
        transform="rotate(15 19 2.75)"
      />

      {/* Vein line on bicep — subtle strength detail */}
      <path
        d="M9 8.5 Q11 7.5 13 8"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
        fill="none"
        opacity="0.3"
      />
    </svg>
  );
}

/**
 * Limp noodle arm — downvote / negative reaction.
 *
 * A sad, droopy arm hanging with no muscle definition. Thin strokes,
 * no fill — just a pathetic wobble from shoulder to dangling fingers.
 * The anti-flex.
 */
export function WeakArm({ size = 14, className }: ArmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      {/* Shoulder — small, sad */}
      <circle cx="8" cy="3" r="2" stroke="currentColor" strokeWidth="1.2" fill="none" />

      {/* Upper arm — drooping down weakly */}
      <path
        d="M8 5 Q9 8 8 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Forearm — wobbly noodle continuing down */}
      <path
        d="M8 12 Q7 15 9 18"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Limp hand — dangling fingers */}
      <path
        d="M9 18 Q10 19.5 9.5 21"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M9 18 Q8 19.5 8.5 20.5"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
      <path
        d="M9 18 Q10.5 19 11 20"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
