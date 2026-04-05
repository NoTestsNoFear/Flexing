"use client";

import type { ElementType } from "react";
import { cn } from "@/lib/cn";
import type { PostType } from "@/types";
import { LayoutGrid, Users, Bot, CheckCircle } from "lucide-react";

export type FeedFilterValue = PostType | "all";

interface FeedFilterProps {
  value: FeedFilterValue;
  onChange: (v: FeedFilterValue) => void;
  counts: Record<FeedFilterValue, number>;
}

const FILTERS: { value: FeedFilterValue; label: string; icon: ElementType }[] = [
  { value: "all",     label: "All",      icon: LayoutGrid  },
  { value: "human",   label: "Tasks",    icon: Users       },
  { value: "agent",   label: "Agents",   icon: Bot         },
  { value: "outcome", label: "Outcomes", icon: CheckCircle },
];

export function FeedFilter({ value, onChange, counts }: FeedFilterProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 p-1 rounded-xl",
        "bg-[var(--bg-muted)] border border-[var(--border)]",
        "overflow-x-auto scrollbar-none"
      )}
      role="group"
      aria-label="Filter posts"
    >
      {FILTERS.map(({ value: v, label, icon: Icon }) => {
        const active = value === v;
        return (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm transition-all duration-150",
              "whitespace-nowrap cursor-pointer",
              active
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] font-medium shadow-[var(--shadow-sm)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            )}
            aria-pressed={active}
          >
            <Icon size={14} />
            {label}
            <span
              className={cn(
                "ml-0.5 text-xs px-1.5 py-0.5 rounded-full",
                active
                  ? "bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                  : "bg-[var(--bg-card)] text-[var(--text-muted)]"
              )}
            >
              {counts[v]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
