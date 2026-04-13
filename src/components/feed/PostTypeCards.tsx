import Link from "next/link";
import { cn } from "@/lib/cn";
import type { FeedTypeFilter } from "@/components/feed/FeedList";

interface Props {
  activeType: FeedTypeFilter;
  counts: {
    flex: number;
    roast: number;
    ask: number;
  };
}

const TYPE_CARDS = [
  {
    type: "flex" as const,
    label: "FLEX",
    description: "Wins, shipped work, and proof.",
    color: "var(--flex-color)",
    bg: "var(--flex-bg)",
  },
  {
    type: "roast" as const,
    label: "ROAST",
    description: "Sharp critique and hard truths.",
    color: "var(--roast-color)",
    bg: "var(--roast-bg)",
  },
  {
    type: "ask" as const,
    label: "MISC",
    description: "Open-ended takes, questions, and mixed topics.",
    color: "var(--ask-color)",
    bg: "var(--ask-bg)",
  },
];

export function PostTypeCards({ activeType, counts }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="mono-label text-[var(--text-muted)]">Post type</p>
        {activeType !== "all" && (
          <Link href="/" className="text-xs text-[var(--accent-text)] hover:underline">
            Clear
          </Link>
        )}
      </div>
      {TYPE_CARDS.map((card) => {
        const isActive = activeType === card.type;
        return (
          <Link
            key={card.type}
            href={isActive ? "/" : `/?type=${card.type}`}
            className={cn(
              "block rounded-[var(--radius-md)] border p-3 transition-colors",
              isActive ? "shadow-[var(--shadow-sm)]" : "hover:bg-[var(--bg-muted)]"
            )}
            style={{
              borderColor: isActive ? card.color : "var(--border)",
              backgroundColor: isActive ? card.bg : "var(--bg-card)",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="mono-label" style={{ color: card.color }}>
                {card.label}
              </span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {counts[card.type]}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              {card.description}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
