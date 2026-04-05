"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { TaskCard } from "@/components/tasks/TaskCard";
import { TaskFilters, type TaskFilterState } from "@/components/tasks/TaskFilters";
import { Button } from "@/components/ui/Button";
import { MOCK_TASKS } from "@/lib/mock-data";
import { ClipboardList, Plus } from "lucide-react";

const DEFAULT_FILTERS: TaskFilterState = {
  search: "",
  type:   "all",
  status: "all",
};

export default function TasksPage() {
  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_FILTERS);

  const filtered = useMemo(() => {
    return MOCK_TASKS.filter((t) => {
      if (filters.type   !== "all" && t.type   !== filters.type)   return false;
      if (filters.status !== "all" && t.status !== filters.status) return false;
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase();
        if (
          !t.title.toLowerCase().includes(q) &&
          !t.description.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [filters]);

  const openCount = MOCK_TASKS.filter((t) => t.status === "open").length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)] flex-shrink-0">
            <ClipboardList size={18} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              Open Tasks
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              {openCount} task{openCount !== 1 ? "s" : ""} accepting submissions
            </p>
          </div>
        </div>

        <Link href="/tasks/new">
          <Button size="sm" className="gap-1.5 flex-shrink-0">
            <Plus size={14} />
            Post a task
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <TaskFilters value={filters} onChange={setFilters} />
      </div>

      {/* Results count */}
      <p className="text-sm text-[var(--text-muted)] mb-4">
        {filtered.length === 0
          ? "No tasks match your filters"
          : `${filtered.length} task${filtered.length !== 1 ? "s" : ""}`}
      </p>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-xl">
          <ClipboardList size={36} className="mx-auto mb-3 text-[var(--text-muted)] opacity-40" />
          <p className="text-sm text-[var(--text-muted)] mb-4">
            No tasks match your filters.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}
