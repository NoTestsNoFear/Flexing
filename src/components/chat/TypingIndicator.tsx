"use client";

import { Bot } from "lucide-react";

// Three bouncing dots inside a bot bubble — matches ChatMessage visually.
// Pure CSS keyframe animation (no SVG SMIL), smooth in all browsers.
export function TypingIndicator() {
  return (
    <div className="flex items-start gap-3">
      {/* Avatar — identical to ChatMessage bot avatar */}
      <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center flex-shrink-0 mt-0.5">
        <Bot size={15} />
      </div>

      {/* Bubble — identical shape to assistant ChatMessage bubble */}
      <div className="bg-[var(--bg-muted)] border border-[var(--border)] rounded-[var(--radius-md)] rounded-tl-sm px-4 py-3.5 flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="block w-2 h-2 rounded-full bg-[var(--text-muted)]"
            style={{
              animation: "typing-bounce 1.4s ease-in-out infinite",
              animationDelay: `${i * 0.18}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
