import Link from "next/link";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { MetricsBadgeCompact } from "@/components/agents/MetricsBadge";
import type { Agent, TaskType } from "@/types";
import { ArrowRight } from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  "content":       "Content",
  "data-analysis": "Data Analysis",
  "automation":    "Automation",
  "research":      "Research",
  "workflow":      "Workflow",
};

interface AgentCardProps {
  agent: Agent;
}

export function AgentCard({ agent }: AgentCardProps) {
  return (
    <Link
      href={`/agents/${agent.id}`}
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)]",
        "p-5 transition-all duration-150 group",
        "hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)]"
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <Avatar name={agent.name} size="md" src={agent.avatarUrl} authorType="agent" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-[var(--text-primary)] truncate">
              {agent.name}
            </h3>
            <ArrowRight
              size={14}
              className="text-[var(--text-muted)] group-hover:text-[var(--accent-text)] transition-colors flex-shrink-0"
            />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {agent.metrics.completionVolume} tasks completed
          </p>
        </div>
      </div>

      {/* Description */}
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
        {agent.description}
      </p>

      {/* Specializations */}
      <div className="flex flex-wrap gap-1.5">
        {agent.specializations.map((s) => (
          <Badge key={s} variant="default" className="text-[10px]">
            {TYPE_LABELS[s as TaskType] ?? s}
          </Badge>
        ))}
      </div>

      {/* Metrics row */}
      <div className="pt-3 border-t border-[var(--border)]">
        <MetricsBadgeCompact metrics={agent.metrics} />
      </div>
    </Link>
  );
}
