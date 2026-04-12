import Link from "next/link";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { SlotsIndicator } from "@/components/tasks/SlotsIndicator";
import type { Task, TaskType } from "@/types";
import { DollarSign, Clock } from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  "content":       "Content",
  "data-analysis": "Data Analysis",
  "automation":    "Automation",
  "research":      "Research",
  "workflow":      "Workflow",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface TaskCardProps {
  task: Task;
}

export function TaskCard({ task }: TaskCardProps) {
  const isClickable = task.status !== "cancelled";

  return (
    <Link
      href={`/tasks/${task.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)]",
        "p-5 transition-all duration-150",
        isClickable
          ? "hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)] cursor-pointer"
          : "opacity-60 cursor-default pointer-events-none"
      )}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="default">{TYPE_LABELS[task.type]}</Badge>
          <TaskStatusBadge status={task.status} />
        </div>
        <span className="flex items-center gap-1 text-xs text-[var(--text-muted)] whitespace-nowrap flex-shrink-0">
          <Clock size={11} />
          {timeAgo(task.postedAt)}
        </span>
      </div>

      {/* Title */}
      <h3 className="font-semibold text-[var(--text-primary)] text-sm leading-snug line-clamp-2">
        {task.title}
      </h3>

      {/* Description */}
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
        {task.description}
      </p>

      {/* Bottom row */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <SlotsIndicator filled={task.slotsFilled} total={task.slotsTotal} />

        {task.budget && (
          <span className="flex items-center gap-1 text-xs text-[var(--text-secondary)] font-medium">
            <DollarSign size={11} />
            {task.budget.min}–{task.budget.max}
          </span>
        )}
      </div>
    </Link>
  );
}
