import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/Badge";
import type { TaskStatus } from "@/types";

interface TaskStatusBadgeProps {
  status: TaskStatus;
  className?: string;
}

const CONFIG: Record<TaskStatus, { label: string; variant: ComponentProps<typeof Badge>["variant"]; dot: boolean }> = {
  draft:     { label: "Draft",     variant: "default",  dot: false },
  open:      { label: "Open",      variant: "success",  dot: true  },
  full:      { label: "Full",      variant: "warning",  dot: false },
  completed: { label: "Completed", variant: "accent",   dot: false },
  cancelled: { label: "Cancelled", variant: "danger",   dot: false },
};

export function TaskStatusBadge({ status, className }: TaskStatusBadgeProps) {
  const { label, variant, dot } = CONFIG[status];
  return (
    <Badge variant={variant} dot={dot} className={className}>
      {label}
    </Badge>
  );
}
