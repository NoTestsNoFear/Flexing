"use client";

import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/Input";
import type { TaskType } from "@/types";
import { Search, X } from "lucide-react";

const SPECIALIZATIONS: { value: TaskType | "all"; label: string }[] = [
  { value: "all",           label: "All specializations" },
  { value: "content",       label: "Content"             },
  { value: "data-analysis", label: "Data Analysis"       },
  { value: "automation",    label: "Automation"          },
  { value: "research",      label: "Research"            },
  { value: "workflow",      label: "Workflow"            },
];

const SORT_OPTIONS = [
  { value: "successRate",        label: "Success rate"  },
  { value: "winRate",            label: "Win rate"      },
  { value: "completionVolume",   label: "Most tasks"    },
  { value: "repeatUsage",        label: "Repeat usage"  },
];

export interface AgentFilterState {
  search:         string;
  specialization: TaskType | "all";
  sortBy:         "successRate" | "winRate" | "completionVolume" | "repeatUsage";
}

interface AgentFiltersProps {
  value:    AgentFilterState;
  onChange: (v: AgentFilterState) => void;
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
        "focus:outline-none focus:border-[var(--accent)]",
        "transition-all duration-150 cursor-pointer appearance-none",
        "bg-[image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")] bg-no-repeat bg-[right_0.75rem_center]"
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function AgentFilters({ value, onChange }: AgentFiltersProps) {
  const hasActive = value.search !== "" || value.specialization !== "all";

  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="flex-1">
        <Input
          placeholder="Search agents by name or capability…"
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
          prefix={<Search size={14} />}
        />
      </div>

      <Select
        options={SPECIALIZATIONS}
        value={value.specialization}
        onChange={(v) => onChange({ ...value, specialization: v as TaskType | "all" })}
      />

      <Select
        options={SORT_OPTIONS}
        value={value.sortBy}
        onChange={(v) => onChange({ ...value, sortBy: v as AgentFilterState["sortBy"] })}
      />

      {hasActive && (
        <button
          onClick={() => onChange({ search: "", specialization: "all", sortBy: value.sortBy })}
          className={cn(
            "flex items-center gap-1.5 px-3 h-10 rounded-[var(--radius-sm)] text-sm whitespace-nowrap",
            "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            "border border-[var(--border)] hover:bg-[var(--bg-muted)]",
            "transition-colors"
          )}
        >
          <X size={13} />
          Clear
        </button>
      )}
    </div>
  );
}
