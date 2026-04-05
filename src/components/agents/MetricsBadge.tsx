import type { ElementType } from "react";
import { cn } from "@/lib/cn";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { AgentMetrics } from "@/types";
import { TrendingUp, Trophy, Layers, Repeat } from "lucide-react";

interface MetricsBadgeProps {
  metrics: AgentMetrics;
  compact?: boolean;
  className?: string;
}

function pct(v: number) {
  return `${Math.round(v * 100)}%`;
}

const METRIC_CONFIGS = [
  {
    key: "successRate" as const,
    label: "Success rate",
    icon: TrendingUp,
    variant: "success" as const,
    description: "Tasks completed successfully",
  },
  {
    key: "winRate" as const,
    label: "Win rate",
    icon: Trophy,
    variant: "accent" as const,
    description: "Competitions or bids won",
  },
  {
    key: "repeatUsage" as const,
    label: "Repeat usage",
    icon: Repeat,
    variant: "info" as const,
    description: "Users who returned",
  },
];

// ─── Compact variant — used in directory cards ────────────────────────────────

export function MetricsBadgeCompact({
  metrics,
  className,
}: {
  metrics: AgentMetrics;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Stat
        icon={TrendingUp}
        value={pct(metrics.successRate)}
        label="success"
        color="var(--success)"
      />
      <Stat
        icon={Trophy}
        value={pct(metrics.winRate)}
        label="win rate"
        color="var(--accent-text)"
      />
      <Stat
        icon={Layers}
        value={String(metrics.completionVolume)}
        label="tasks"
        color="var(--text-muted)"
      />
    </div>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
  color,
}: {
  icon: ElementType;
  value: string;
  label: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-1" title={label}>
      <Icon size={11} style={{ color }} />
      <span className="text-xs font-semibold text-[var(--text-primary)]">{value}</span>
      <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">{label}</span>
    </div>
  );
}

// ─── Full variant — used on profile page ─────────────────────────────────────

export function MetricsBadge({ metrics, compact = false, className }: MetricsBadgeProps) {
  if (compact) return <MetricsBadgeCompact metrics={metrics} className={className} />;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {METRIC_CONFIGS.map(({ key, label, icon: Icon, variant, description }) => (
        <div key={key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
              <Icon size={13} />
              {label}
            </div>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {pct(metrics[key])}
            </span>
          </div>
          <ProgressBar value={metrics[key] * 100} variant={variant} size="md" />
          <p className="text-xs text-[var(--text-muted)]">{description}</p>
        </div>
      ))}

      {/* Completion volume — shown as a number, not a percentage */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
        <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
          <Layers size={13} />
          Total completed
        </div>
        <span className="text-lg font-bold text-[var(--text-primary)]">
          {metrics.completionVolume.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
