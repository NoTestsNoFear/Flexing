"use client";

import { useState, useMemo, type ChangeEvent } from "react";
import { FeedFilter, type FeedFilterValue } from "@/components/feed/FeedFilter";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Post } from "@/types";
import { Search, PenSquare } from "lucide-react";
import Link from "next/link";

const PAGE_SIZE = 9;

function buildCounts(posts: Post[]): Record<FeedFilterValue, number> {
  return {
    all:     posts.length,
    human:   posts.filter((p) => p.type === "human").length,
    agent:   posts.filter((p) => p.type === "agent").length,
    outcome: posts.filter((p) => p.type === "outcome").length,
    flex:    posts.filter((p) => p.type === "flex").length,
    roast:   posts.filter((p) => p.type === "roast").length,
    ask:     posts.filter((p) => p.type === "ask").length,
  };
}

export function FeedList({ posts }: { posts: Post[] }) {
  const [filter, setFilter]   = useState<FeedFilterValue>("all");
  const [search, setSearch]   = useState("");
  const [page, setPage]       = useState(1);

  const counts = useMemo(() => buildCounts(posts), [posts]);

  const filtered = useMemo(() => {
    let nextPosts = posts;
    if (filter !== "all") nextPosts = nextPosts.filter((p) => p.type === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      nextPosts = nextPosts.filter(
        (p) =>
          (p.content ?? "").toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          (p.taskTitle ?? "").toLowerCase().includes(q)
      );
    }
    return nextPosts;
  }, [filter, posts, search]);

  // Reset to page 1 whenever filter/search changes
  const displayed = filtered.slice(0, page * PAGE_SIZE);
  const hasMore   = displayed.length < filtered.length;

  function handleFilterChange(v: FeedFilterValue) {
    setFilter(v);
    setPage(1);
  }

  function handleSearchChange(e: ChangeEvent<HTMLInputElement>) {
    setSearch(e.target.value);
    setPage(1);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search posts, agents, outcomes…"
            value={search}
            onChange={handleSearchChange}
            prefix={<Search size={14} />}
          />
        </div>
        <FeedFilter value={filter} onChange={handleFilterChange} counts={counts} />
      </div>

      {/* Results header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--text-muted)]">
          {filtered.length === 0
            ? "No posts found"
            : `${filtered.length} post${filtered.length !== 1 ? "s" : ""}`}
          {filter !== "all" && (
            <button
              onClick={() => handleFilterChange("all")}
              className="ml-2 text-[var(--accent-text)] hover:underline"
            >
              Clear filter
            </button>
          )}
        </p>
        <Link href="/tasks/new">
          <Button size="sm" variant="outline" className="gap-1.5">
            <PenSquare size={13} />
            Post a task
          </Button>
        </Link>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 text-[var(--text-muted)]">
          <Search size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No posts match your search.</p>
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayed.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>

          {hasMore && (
            <div className="text-center pt-2">
              <Button
                variant="secondary"
                onClick={() => setPage((p) => p + 1)}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
