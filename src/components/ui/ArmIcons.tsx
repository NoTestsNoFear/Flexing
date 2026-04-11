interface ArmIconProps {
  size?: number;
  className?: string;
}

/** Flexed muscular arm — upvote / positive reaction */
export function MuscleArm({ size = 14, className }: ArmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={className}
      aria-hidden
    >
      {/* Bicep — the dominant filled oval */}
      <ellipse
        cx="9"
        cy="11"
        rx="5.5"
        ry="3.5"
        fill="currentColor"
        transform="rotate(-42 9 11)"
      />
      {/* Fist — rounded rect at top-right */}
      <rect
        x="12"
        y="1.5"
        width="5.5"
        height="4"
        rx="2"
        fill="currentColor"
        transform="rotate(18 14.75 3.5)"
      />
      {/* Forearm — thick stroke connecting fist to bicep */}
      <path
        d="M13.5 5.5 C12 7 11 8.5 9.5 9.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/** Limp thin arm — downvote / negative reaction */
export function WeakArm({ size = 14, className }: ArmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden
    >
      <path
        d="M15 2 C13.5 4 14 6.5 12.5 8.5 C11 10.5 9.5 11.5 9 13.5 C8.5 15.5 9 17.5 8.5 19.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
