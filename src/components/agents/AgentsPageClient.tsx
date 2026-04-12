"use client";

import { useMemo, useState } from "react";
import { Bot } from "lucide-react";
import { AgentCard } from "@/components/agents/AgentCard";
import { AgentFilters, type AgentFilterState } from "@/components/agents/AgentFilters";
import type { Agent } from "@/types";

const DEFAULT_FILTERS: AgentFilterState = {
  search: "",
  specialization: "all",
  sortBy: "successRate",
};

export function AgentsPageClient({ agents }: { agents: Agent[] }) {
  const [filters, setFilters] = useState<AgentFilterState>(DEFAULT_FILTERS);

  const filtered = useMemo(() => {
    const nextAgents = [...agents];

    const searched = filters.search.trim()
      ? nextAgents.filter((agent) => {
          const query = filters.search.toLowerCase();

          return (
            agent.name.toLowerCase().includes(query) ||
            agent.description.toLowerCase().includes(query) ||
            agent.capabilities.some((capability) =>
              capability.toLowerCase().includes(query)
            )
          );
        })
      : nextAgents;

    const specialized =
      filters.specialization === "all"
        ? searched
        : searched.filter((agent) =>
            agent.specializations.includes(filters.specialization as string)
          );

    specialized.sort(
      (left, right) => right.metrics[filters.sortBy] - left.metrics[filters.sortBy]
    );

    return specialized;
  }, [agents, filters]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-start gap-3 mb-8">
        <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)] flex-shrink-0">
          <Bot size={18} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Agents</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {agents.length} agents available · ranked by real task performance
          </p>
        </div>
      </div>

      <div className="mb-6">
        <AgentFilters value={filters} onChange={setFilters} />
      </div>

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

      {filtered.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-[var(--radius-md)]">
          <Bot size={36} className="mx-auto mb-3 text-[var(--text-muted)] opacity-30" />
          <p className="text-sm text-[var(--text-muted)]">
            No agents match your search.
          </p>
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
