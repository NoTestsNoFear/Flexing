"use client";

import { cn } from "@/lib/cn";

interface OptionChipsProps {
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
}

export function OptionChips({ options, onSelect, disabled = false }: OptionChipsProps) {
  return (
    <div className="flex flex-col gap-2 ml-11 mt-2 max-w-xl">
      {options.map((option, i) => (
        <button
          key={option}
          onClick={() => onSelect(option)}
          disabled={disabled}
          className={cn(
            "group flex items-start gap-3 w-full text-left",
            "px-4 py-3 rounded-[var(--radius-md)]",
            "border border-[var(--border)] bg-[var(--bg-card)]",
            "text-sm text-[var(--text-primary)] leading-relaxed",
            "hover:border-[var(--accent)] hover:bg-[var(--accent-subtle)]",
            "hover:shadow-sm",
            "active:scale-[0.99]",
            "transition-all duration-150",
            "disabled:opacity-40 disabled:cursor-not-allowed",
            "cursor-pointer"
          )}
        >
          <span
            className={cn(
              "flex-shrink-0 flex items-center justify-center",
              "w-6 h-6 mt-px rounded-full",
              "border border-[var(--border)] bg-[var(--bg-muted)]",
              "text-[11px] font-semibold text-[var(--text-muted)]",
              "group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)]",
              "group-hover:text-white",
              "transition-colors"
            )}
          >
            {String.fromCharCode(65 + i)}
          </span>
          <span className="flex-1">{option}</span>
        </button>
      ))}
    </div>
  );
}
