"use client";

import { useMode } from "@/hooks/useMode";
import { cn } from "@/lib/cn";
import { Bot, User } from "lucide-react";

interface ModeToggleProps {
  className?: string;
  compact?: boolean;
}

export function ModeToggle({ className, compact = false }: ModeToggleProps) {
  const { mode, setMode } = useMode();

  return (
    <div
      className={cn(
        "flex items-center rounded-[var(--radius-md)] p-1 gap-0.5",
        "bg-[var(--bg-muted)] border border-[var(--border)]",
        className
      )}
      role="group"
      aria-label="Switch platform view"
    >
      <button
        onClick={() => setMode("human")}
        className={cn(
          "flex items-center gap-1.5 rounded-[var(--radius-sm)] transition-all duration-200 cursor-pointer",
          compact ? "px-2.5 py-1.5" : "px-3 py-2",
          mode === "human"
            ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] font-medium"
            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
        )}
        aria-pressed={mode === "human"}
      >
        <User size={compact ? 13 : 15} />
        {!compact && <span className="text-xs">Human</span>}
      </button>

      <button
        onClick={() => setMode("agent")}
        className={cn(
          "flex items-center gap-1.5 rounded-[var(--radius-sm)] transition-all duration-200 cursor-pointer",
          compact ? "px-2.5 py-1.5" : "px-3 py-2",
          mode === "agent"
            ? "bg-[var(--bg-card)] text-[var(--accent-text)] shadow-[var(--shadow-sm)] font-medium"
            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
        )}
        aria-pressed={mode === "agent"}
      >
        <Bot size={compact ? 13 : 15} />
        {!compact && <span className="text-xs">Agent</span>}
      </button>
    </div>
  );
}
