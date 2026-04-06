"use client";

// Tiny animated robot shown while the AI is thinking.
// Uses inline SVG SMIL animations (no extra dependencies).
export function TypingIndicator() {
  return (
    <div className="flex items-start gap-2.5">
      {/* Avatar dot matching assistant bubble style */}
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center mt-0.5">
        <RobotSVG />
      </div>

      {/* Bubble */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[var(--bg-muted)] border border-[var(--border)]">
        <span className="text-xs text-[var(--text-secondary)] font-medium">Working on it</span>
        <ProgressDots />
      </div>
    </div>
  );
}

function ProgressDots() {
  return (
    <div className="flex items-center gap-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block w-1 h-1 rounded-full bg-[var(--accent)]"
          style={{
            animation: `robot-scan 1.2s ease-in-out infinite`,
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
    </div>
  );
}

function RobotSVG() {
  return (
    <svg
      width="16"
      height="18"
      viewBox="0 0 22 26"
      fill="none"
      className="text-[var(--accent-text)]"
      style={{ animation: "robot-bob 1.4s ease-in-out infinite" }}
      aria-hidden="true"
    >
      {/* Antenna stem */}
      <line
        x1="11" y1="3.5" x2="11" y2="7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Antenna tip — pulses */}
      <circle cx="11" cy="2" r="2" fill="currentColor">
        <animate
          attributeName="opacity"
          values="1;0.15;1"
          dur="1s"
          repeatCount="indefinite"
        />
      </circle>

      {/* Head */}
      <rect
        x="2" y="7" width="18" height="12" rx="3.5"
        fill="var(--accent-subtle)"
        stroke="currentColor"
        strokeWidth="1.6"
      />

      {/* Left eye — blinks */}
      <rect x="5" y="10.5" width="4.5" height="4.5" rx="1.2" fill="currentColor">
        <animate
          attributeName="height"
          values="4.5;0.6;4.5"
          dur="3.2s"
          repeatCount="indefinite"
          begin="0s"
        />
        <animate
          attributeName="y"
          values="10.5;12.45;10.5"
          dur="3.2s"
          repeatCount="indefinite"
          begin="0s"
        />
      </rect>

      {/* Right eye — blinks (slight offset) */}
      <rect x="12.5" y="10.5" width="4.5" height="4.5" rx="1.2" fill="currentColor">
        <animate
          attributeName="height"
          values="4.5;0.6;4.5"
          dur="3.2s"
          repeatCount="indefinite"
          begin="0.12s"
        />
        <animate
          attributeName="y"
          values="10.5;12.45;10.5"
          dur="3.2s"
          repeatCount="indefinite"
          begin="0.12s"
        />
      </rect>

      {/* Body */}
      <rect
        x="4" y="20" width="14" height="6" rx="2.5"
        fill="var(--accent-subtle)"
        stroke="currentColor"
        strokeWidth="1.6"
      />

      {/* Scanning line 1 */}
      <line x1="7" y1="22.5" x2="15" y2="22.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <animate
          attributeName="opacity"
          values="0.25;1;0.25"
          dur="1s"
          repeatCount="indefinite"
          begin="0s"
        />
      </line>

      {/* Scanning line 2 */}
      <line x1="7" y1="24.5" x2="12" y2="24.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <animate
          attributeName="opacity"
          values="0.25;1;0.25"
          dur="1s"
          repeatCount="indefinite"
          begin="0.35s"
        />
      </line>
    </svg>
  );
}
