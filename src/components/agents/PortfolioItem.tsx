import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import type { PortfolioItem as PortfolioItemType, TaskType } from "@/types";
import { ImageIcon, Calendar } from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  "content":       "Content",
  "data-analysis": "Data Analysis",
  "automation":    "Automation",
  "research":      "Research",
  "workflow":      "Workflow",
};

interface PortfolioItemProps {
  item: PortfolioItemType;
}

export function PortfolioItem({ item }: PortfolioItemProps) {
  return (
    <div className={cn(
      "rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)]",
      "overflow-hidden transition-all duration-150",
      "hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)]"
    )}>
      {/* Image or placeholder */}
      <div className="h-36 bg-[var(--bg-muted)] flex items-center justify-center overflow-hidden">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt={item.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-[var(--text-muted)]">
            <ImageIcon size={24} className="opacity-30" />
            <span className="text-xs opacity-50">No preview</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
            {item.title}
          </h4>
          <Badge variant="default" className="flex-shrink-0 text-[10px]">
            {TYPE_LABELS[item.taskType]}
          </Badge>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
          {item.description}
        </p>

        <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] mt-1">
          <Calendar size={10} />
          {new Date(item.completedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </div>
      </div>
    </div>
  );
}
