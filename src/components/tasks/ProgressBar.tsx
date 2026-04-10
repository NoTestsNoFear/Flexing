"use client";

import { cn } from "@/lib/cn";

export type GapStatus = "none" | "partial" | "done";

export interface ProgressState {
  goal: GapStatus;
  scope: GapStatus;
  constraints: GapStatus;
  criteria: GapStatus;
}

const SEGMENTS: { key: keyof ProgressState; label: string }[] = [
  { key: "goal", label: "Goal" },
  { key: "scope", label: "Scope" },
  { key: "constraints", label: "Constraints" },
  { key: "criteria", label: "Criteria" },
];

function segmentColor(status: GapStatus): string {
  if (status === "done") return "bg-[var(--accent)]";
  if (status === "partial") return "bg-[var(--accent)] opacity-40";
  return "bg-[var(--border)]";
}

export function ProgressBar({ state }: { state: ProgressState }) {
  const doneCount = Object.values(state).filter((s) => s === "done").length;
  const allDone = doneCount === 4;

  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <div className="flex items-center gap-1.5 flex-1">
        {SEGMENTS.map((seg) => (
          <div key={seg.key} className="flex flex-col items-center gap-1 flex-1">
            <div
              className={cn(
                "h-1.5 w-full rounded-full transition-all duration-500",
                segmentColor(state[seg.key])
              )}
            />
            <span
              className={cn(
                "text-[9px] font-medium uppercase tracking-wider transition-colors",
                state[seg.key] === "done"
                  ? "text-[var(--accent-text)]"
                  : "text-[var(--text-muted)]"
              )}
            >
              {seg.label}
            </span>
          </div>
        ))}
      </div>
      <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0 min-w-[80px] text-right">
        {allDone ? "Ready to generate" : `${doneCount}/4 understood`}
      </span>
    </div>
  );
}
