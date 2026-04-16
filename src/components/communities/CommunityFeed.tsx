"use client";

import { useState } from "react";
import { PostCard } from "@/components/feed/PostCard";
import type { Post } from "@/types";

interface Props {
  slug: string;
  initialPosts: Post[];
}

const PAGE_SIZE = 20;

export function CommunityFeed({ slug, initialPosts }: Props) {
  const [items, setItems] = useState<Post[]>(initialPosts);
  const [nextOffset, setNextOffset] = useState<number | null>(
    initialPosts.length >= PAGE_SIZE ? initialPosts.length : null
  );
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    if (loading || nextOffset == null) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/communities/${encodeURIComponent(slug)}/posts?limit=${PAGE_SIZE}&offset=${nextOffset}`
      );
      if (!res.ok) return;
      const body = await res.json();
      const newPosts: Post[] = body.data ?? [];
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...newPosts.filter((p: Post) => !seen.has(p.id))];
      });
      setNextOffset(body.pageInfo?.nextOffset ?? null);
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <p className="text-center text-sm text-[var(--text-muted)] py-16">
        No posts in this community yet. Be the first to post!
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4">
        {items.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
      {nextOffset != null && (
        <div className="flex justify-center mt-6">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loading}
            className="px-4 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-card)] text-sm text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
