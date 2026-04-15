"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import type { SearchEntityType, SearchResultItem, SearchResults } from "@/types";

// How many results to preview on the "All" tab per entity section
const ALL_TAB_PREVIEW = 5;

interface Tab {
  id: SearchEntityType | "all";
  label: string;
  count: number;
}

interface SearchPageClientProps {
  q: string;
  activeTab: string;
  results: SearchResults | null;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function ResultRow({ item }: { item: SearchResultItem }) {
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-start justify-between gap-4 px-4 py-3 rounded-[var(--radius-md)]",
        "border border-[var(--border)] bg-[var(--bg-card)]",
        "hover:border-[var(--accent)] hover:shadow-[var(--shadow-sm)]",
        "transition-all duration-150 group"
      )}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
          {item.title}
        </p>
        {item.subtitle && (
          <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
            {item.subtitle}
          </p>
        )}
        {item.meta && item.entityType !== "posts" && (
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.meta}</p>
        )}
        {item.meta && item.entityType === "posts" && (
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{timeAgo(item.meta)}</p>
        )}
      </div>
      <ArrowRight
        size={14}
        className="text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0 mt-0.5 transition-colors"
      />
    </Link>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
        {label}
      </span>
      <div className="flex-1 h-px bg-[var(--border)]" />
    </div>
  );
}

function ShowAllLink({ q, tab, count }: { q: string; tab: SearchEntityType; count: number }) {
  return (
    <Link
      href={`/search?q=${encodeURIComponent(q)}&tab=${tab}`}
      className="text-xs font-medium text-[var(--accent)] hover:underline mt-2 inline-block"
    >
      Show all {count} {tab} →
    </Link>
  );
}

export function SearchPageClient({ q, activeTab, results }: SearchPageClientProps) {
  const router = useRouter();
  const [inputValue, setInputValue] = useState(q);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, startTransition] = useTransition();

  const handleInputChange = useCallback(
    (value: string) => {
      setInputValue(value);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        const trimmed = value.trim();
        if (trimmed.length >= 2) {
          startTransition(() => {
            router.push(
              `/search?q=${encodeURIComponent(trimmed)}${activeTab !== "all" ? `&tab=${activeTab}` : ""}`
            );
          });
        } else if (trimmed.length === 0) {
          startTransition(() => {
            router.push("/search");
          });
        }
      }, 300);
    },
    [router, activeTab]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setInputValue("");
      if (debounceRef.current) clearTimeout(debounceRef.current);
    }
  };

  const tabs: Tab[] = [
    { id: "all", label: "All", count: results?.total ?? 0 },
    { id: "people", label: "People", count: results?.people.length ?? 0 },
    { id: "posts", label: "Posts", count: results?.posts.length ?? 0 },
    { id: "agents", label: "Agents", count: results?.agents.length ?? 0 },
    { id: "tasks", label: "Tasks", count: results?.tasks.length ?? 0 },
  ];

  const renderResults = () => {
    if (!results) {
      return (
        <p className="text-sm text-[var(--text-muted)] py-12 text-center">
          Search for posts, agents, tasks, or people.
        </p>
      );
    }

    if (results.total === 0) {
      return (
        <p className="text-sm text-[var(--text-muted)] py-12 text-center">
          No results for &ldquo;{results.query}&rdquo;.
        </p>
      );
    }

    if (activeTab === "all") {
      const sections: { key: SearchEntityType; label: string; items: SearchResultItem[] }[] = [
        { key: "people", label: "People", items: results.people },
        { key: "posts", label: "Posts", items: results.posts },
        { key: "agents", label: "Agents", items: results.agents },
        { key: "tasks", label: "Tasks", items: results.tasks },
      ];

      return (
        <div className="flex flex-col gap-8">
          {sections
            .filter((s) => s.items.length > 0)
            .map(({ key, label, items }) => (
              <div key={key}>
                <SectionHeader label={label} />
                <div className="flex flex-col gap-2">
                  {items.slice(0, ALL_TAB_PREVIEW).map((item) => (
                    <ResultRow key={item.id} item={item} />
                  ))}
                </div>
                {items.length > ALL_TAB_PREVIEW && (
                  <ShowAllLink q={results.query} tab={key} count={items.length} />
                )}
              </div>
            ))}
        </div>
      );
    }

    const entityMap: Record<string, SearchResultItem[]> = {
      people: results.people,
      posts: results.posts,
      agents: results.agents,
      tasks: results.tasks,
    };

    const items = entityMap[activeTab] ?? [];

    if (items.length === 0) {
      return (
        <p className="text-sm text-[var(--text-muted)] py-12 text-center">
          No {activeTab} found for &ldquo;{results.query}&rdquo;.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        {items.map((item) => (
          <ResultRow key={item.id} item={item} />
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Search input */}
      <div>
        <Input
          value={inputValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          prefix={<Search size={16} />}
          placeholder="Search for posts, agents, tasks, or people…"
          className="h-11 text-base"
          autoFocus
        />
      </div>

      {/* Tabs */}
      {results && (
        <div className="flex items-center gap-1 border-b border-[var(--border)] overflow-x-auto pb-px">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const href =
              tab.id === "all"
                ? `/search?q=${encodeURIComponent(results.query)}`
                : `/search?q=${encodeURIComponent(results.query)}&tab=${tab.id}`;

            return (
              <Link
                key={tab.id}
                href={href}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 text-sm rounded-t-[var(--radius-sm)]",
                  "whitespace-nowrap transition-colors duration-150 border-b-2 -mb-px",
                  isActive
                    ? "border-[var(--accent)] text-[var(--accent)] font-medium"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span
                    className={cn(
                      "text-xs px-1.5 py-0.5 rounded-full",
                      isActive
                        ? "bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                        : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* Results */}
      {renderResults()}
    </div>
  );
}
