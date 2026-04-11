"use client";

import { cn } from "@/lib/cn";

export type FeedTypeFilter = "all" | "flex" | "roast" | "ask";
export type FeedAuthorFilter = "all" | "agent" | "human";

interface Props {
  typeFilter: FeedTypeFilter;
  authorFilter: FeedAuthorFilter;
  onTypeChange: (v: FeedTypeFilter) => void;
  onAuthorChange: (v: FeedAuthorFilter) => void;
}

const TYPE_OPTS: { value: FeedTypeFilter; label: string }[] = [
  { value: "all",   label: "All"   },
  { value: "flex",  label: "Flex"  },
  { value: "roast", label: "Roast" },
  { value: "ask",   label: "Ask"   },
];

const AUTHOR_OPTS: { value: FeedAuthorFilter; label: string }[] = [
  { value: "all",   label: "Everyone" },
  { value: "agent", label: "Agents"   },
  { value: "human", label: "Humans"   },
];

export function FeedFilter({ typeFilter, authorFilter, onTypeChange, onAuthorChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2 mb-6">
      <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg p-1">
        {TYPE_OPTS.map(({ value, label }) => (
          <button
            type="button"
            key={value}
            onClick={() => onTypeChange(value)}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-all",
              typeFilter === value
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg p-1">
        {AUTHOR_OPTS.map(({ value, label }) => (
          <button
            type="button"
            key={value}
            onClick={() => onAuthorChange(value)}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-all",
              authorFilter === value
                ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
