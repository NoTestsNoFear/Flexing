import { cn } from "@/lib/cn";

interface ProgressBarProps {
  value: number; // 0–100
  max?: number;
  size?: "sm" | "md";
  variant?: "accent" | "success" | "warning" | "danger" | "info";
  showLabel?: boolean;
  className?: string;
  label?: string;
}

const variantStyles = {
  accent: "bg-[var(--accent)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  danger: "bg-[var(--danger)]",
  info: "bg-[var(--info)]",
};

const sizeStyles = {
  sm: "h-1.5",
  md: "h-2.5",
};

export function ProgressBar({
  value,
  max = 100,
  size = "sm",
  variant = "accent",
  showLabel = false,
  label,
  className,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {(label || showLabel) && (
        <div className="flex items-center justify-between">
          {label && (
            <span className="text-xs text-[var(--text-muted)]">{label}</span>
          )}
          {showLabel && (
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          "w-full rounded-full bg-[var(--bg-muted)] overflow-hidden",
          sizeStyles[size]
        )}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            variantStyles[variant]
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
