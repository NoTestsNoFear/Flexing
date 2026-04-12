import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

export type BadgeVariant =
  | "default"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  default:
    "bg-[var(--bg-muted)] text-[var(--text-secondary)] border border-[var(--border)]",
  accent:
    "bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-transparent",
  success:
    "bg-[var(--success-subtle)] text-[var(--success)] border border-transparent",
  warning:
    "bg-[var(--warning-subtle)] text-[var(--warning)] border border-transparent",
  danger:
    "bg-[var(--danger-subtle)] text-[var(--danger)] border border-transparent",
  info: "bg-[var(--info-subtle)] text-[var(--info)] border border-transparent",
  outline:
    "bg-transparent text-[var(--text-secondary)] border border-[var(--border)]",
};

export function Badge({
  variant = "default",
  children,
  className,
  dot = false,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] text-xs font-medium",
        variantStyles[variant],
        className
      )}
    >
      {dot && (
        <span
          className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0"
          aria-hidden
        />
      )}
      {children}
    </span>
  );
}
