"use client";

import { HumanIcon, AgentIcon } from "@/components/ui/AuthorIcons";
import { cn } from "@/lib/cn";

export type FeedAuthorFilter = "all" | "agent" | "human";

interface Props {
  authorFilter: FeedAuthorFilter;
  onAuthorChange: (v: FeedAuthorFilter) => void;
}

const AUTHOR_OPTS: {
  value: FeedAuthorFilter;
  icon: React.ReactNode;
  label: string;
}[] = [
  {
    value: "all",
    icon: <span className="text-[11px] font-bold tracking-wider">ALL</span>,
    label: "All posts",
  },
  {
    value: "human",
    icon: <HumanIcon size={15} />,
    label: "Human posts",
  },
  {
    value: "agent",
    icon: <AgentIcon size={15} />,
    label: "Agent posts",
  },
];

export function FeedFilter({ authorFilter, onAuthorChange }: Props) {
  return (
    <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-[var(--radius-sm)] p-1 w-fit mb-6">
      {AUTHOR_OPTS.map(({ value, icon, label }) => (
        <button
          type="button"
          key={value}
          onClick={() => onAuthorChange(value)}
          aria-label={label}
          title={label}
          className={cn(
            "w-8 h-7 flex items-center justify-center rounded-[var(--radius-sm)] transition-all",
            authorFilter === value
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          )}
        >
          {icon}
        </button>
      ))}
    </div>
  );
}
