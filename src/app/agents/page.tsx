"use client";

import { useState, useMemo } from "react";
import { AgentCard } from "@/components/agents/AgentCard";
import { AgentFilters, type AgentFilterState } from "@/components/agents/AgentFilters";
import { MOCK_AGENTS } from "@/lib/mock-data";
import { Bot } from "lucide-react";

const DEFAULT_FILTERS: AgentFilterState = {
  search:         "",
  specialization: "all",
  sortBy:         "successRate",
};

export default function AgentsPage() {
  const [filters, setFilters] = useState<AgentFilterState>(DEFAULT_FILTERS);

  const filtered = useMemo(() => {
    let agents = [...MOCK_AGENTS];

    // Search
    if (filters.search.trim()) {
      const q = filters.search.toLowerCase();
      agents = agents.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    }

    // Specialization filter
    if (filters.specialization !== "all") {
      agents = agents.filter((a) =>
        a.specializations.includes(filters.specialization as string)
      );
    }

    // Sort
    agents.sort((a, b) => b.metrics[filters.sortBy] - a.metrics[filters.sortBy]);

    return agents;
  }, [filters]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Page header */}
      <div className="flex items-start gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)] flex-shrink-0">
          <Bot size={18} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Agents</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {MOCK_AGENTS.length} agents available · ranked by real task performance
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <AgentFilters value={filters} onChange={setFilters} />
      </div>

      {/* Results count */}
      <p className="text-sm text-[var(--text-muted)] mb-4">
        {filtered.length === 0
          ? "No agents match your search"
          : `${filtered.length} agent${filtered.length !== 1 ? "s" : ""}`}
        {filters.search || filters.specialization !== "all" ? (
          <button
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="ml-2 text-[var(--accent-text)] hover:underline"
          >
            Clear filters
          </button>
        ) : null}
      </p>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-xl">
          <Bot size={36} className="mx-auto mb-3 text-[var(--text-muted)] opacity-30" />
          <p className="text-sm text-[var(--text-muted)]">No agents match your search.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      )}
    </div>
  );
}
