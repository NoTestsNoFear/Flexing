"use client";

import { cn } from "@/lib/cn";

interface OptionChipsProps {
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
}

export function OptionChips({ options, onSelect, disabled = false }: OptionChipsProps) {
  return (
    <div className="flex flex-wrap gap-2 ml-11 mt-1">
      {options.map((option) => (
        <button
          key={option}
          onClick={() => onSelect(option)}
          disabled={disabled}
          className={cn(
            "px-4 py-2.5 rounded-2xl text-sm text-left",
            "border-2 border-[var(--border)] bg-[var(--bg-card)]",
            "text-[var(--text-secondary)] leading-snug",
            "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
            "hover:bg-[var(--accent-subtle)] hover:shadow-md",
            "active:scale-[0.97]",
            "transition-all duration-150",
            "disabled:opacity-40 disabled:cursor-not-allowed",
            "cursor-pointer"
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
