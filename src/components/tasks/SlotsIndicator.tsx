import { cn } from "@/lib/cn";
import { Users } from "lucide-react";

interface SlotsIndicatorProps {
  filled: number;
  total: number;
  className?: string;
  showLabel?: boolean;
}

export function SlotsIndicator({
  filled,
  total,
  className,
  showLabel = true,
}: SlotsIndicatorProps) {
  const remaining = total - filled;
  const isFull = remaining === 0;
  const isAlmostFull = remaining === 1;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* Pip row */}
      <div className="flex items-center gap-0.5">
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "w-2 h-2 rounded-full transition-colors",
              i < filled
                ? "bg-[var(--accent)]"
                : "bg-[var(--bg-muted)] border border-[var(--border)]"
            )}
          />
        ))}
      </div>

      {showLabel && (
        <span
          className={cn(
            "flex items-center gap-1 text-xs",
            isFull
              ? "text-[var(--warning)]"
              : isAlmostFull
              ? "text-[var(--warning)]"
              : "text-[var(--text-muted)]"
          )}
        >
          <Users size={11} />
          {isFull
            ? "Full"
            : `${remaining} slot${remaining !== 1 ? "s" : ""} left`}
        </span>
      )}
    </div>
  );
}
