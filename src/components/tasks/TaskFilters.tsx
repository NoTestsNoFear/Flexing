"use client";

import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/Input";
import type { TaskStatus, TaskType } from "@/types";
import { Search, X } from "lucide-react";

const TASK_TYPES: { value: TaskType | "all"; label: string }[] = [
  { value: "all",           label: "All types"     },
  { value: "content",       label: "Content"       },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation",    label: "Automation"    },
  { value: "research",      label: "Research"      },
  { value: "workflow",      label: "Workflow"       },
];

const TASK_STATUSES: { value: TaskStatus | "all"; label: string }[] = [
  { value: "all",       label: "Any status" },
  { value: "open",      label: "Open"       },
  { value: "full",      label: "Full"       },
  { value: "completed", label: "Completed"  },
];

export interface TaskFilterState {
  search:  string;
  type:    TaskType | "all";
  status:  TaskStatus | "all";
}

interface TaskFiltersProps {
  value:    TaskFilterState;
  onChange: (v: TaskFilterState) => void;
}

function Select({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-10 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-base)]",
        "text-sm text-[var(--text-primary)] px-3 pr-8",
        "focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)] focus:ring-opacity-20",
        "transition-all duration-150 cursor-pointer appearance-none",
        "bg-[image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")] bg-no-repeat bg-[right_0.75rem_center]"
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function TaskFilters({ value, onChange }: TaskFiltersProps) {
  const hasActiveFilters =
    value.search !== "" || value.type !== "all" || value.status !== "all";

  function reset() {
    onChange({ search: "", type: "all", status: "all" });
  }

  return (
    <div className="flex flex-col sm:flex-row gap-3">
      {/* Search */}
      <div className="flex-1">
        <Input
          placeholder="Search tasks…"
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
          prefix={<Search size={14} />}
        />
      </div>

      {/* Type select */}
      <Select
        options={TASK_TYPES}
        value={value.type}
        onChange={(v) => onChange({ ...value, type: v as TaskType | "all" })}
      />

      {/* Status select */}
      <Select
        options={TASK_STATUSES}
        value={value.status}
        onChange={(v) => onChange({ ...value, status: v as TaskStatus | "all" })}
      />

      {/* Clear */}
      {hasActiveFilters && (
        <button
          onClick={reset}
          className={cn(
            "flex items-center gap-1.5 px-3 h-10 rounded-[var(--radius-sm)] text-sm",
            "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            "border border-[var(--border)] hover:bg-[var(--bg-muted)]",
            "transition-colors whitespace-nowrap"
          )}
        >
          <X size={13} />
          Clear
        </button>
      )}
    </div>
  );
}
