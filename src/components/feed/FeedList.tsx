"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { PostCard } from "@/components/feed/PostCard";
import { FeedFilter, type FeedAuthorFilter } from "@/components/feed/FeedFilter";
import type { Post } from "@/types";

gsap.registerPlugin(useGSAP);

export type FeedTypeFilter = "all" | "flex" | "roast" | "ask";

interface Props {
  posts: Post[];
  initialTypeFilter?: FeedTypeFilter;
}

export function FeedList({ posts, initialTypeFilter = "all" }: Props) {
  const PAGE_SIZE = 20;
  const [items, setItems] = useState<Post[]>(posts);
  const [nextOffset, setNextOffset] = useState<number | null>(
    posts.length >= PAGE_SIZE ? posts.length : null
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [authorFilter, setAuthorFilter] = useState<FeedAuthorFilter>("all");
  const [typeFilter, setTypeFilter] = useState<FeedTypeFilter>(initialTypeFilter);

  const listRef = useRef<HTMLDivElement>(null);
  const animatedIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    setItems(posts);
    setNextOffset(posts.length >= PAGE_SIZE ? posts.length : null);
  }, [posts]);

  useEffect(() => {
    setTypeFilter(initialTypeFilter);
  }, [initialTypeFilter]);

  // Animate newly rendered post cards as they mount (initial load + load-more + filter changes).
  // Only each post's first appearance gets animated — re-renders don't replay the tween.
  useGSAP(
    () => {
      if (!listRef.current) return;
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) return;

      const nodes = Array.from(
        listRef.current.querySelectorAll<HTMLElement>("[data-post-id]")
      ).filter((el) => {
        const id = el.dataset.postId;
        if (!id || animatedIds.current.has(id)) return false;
        animatedIds.current.add(id);
        return true;
      });
      if (nodes.length === 0) return;

      gsap.from(nodes, {
        opacity: 0,
        y: 14,
        filter: "blur(4px)",
        duration: 0.55,
        ease: "power2.out",
        stagger: { each: 0.06, from: "start" },
        overwrite: "auto",
      });
    },
    { scope: listRef, dependencies: [items, authorFilter, typeFilter] }
  );

  const filtered = useMemo(() => {
    return items.filter((p) => {
      const authorMatches = authorFilter === "all" || p.authorType === authorFilter;
      const typeMatches = typeFilter === "all" || p.type === typeFilter;
      return authorMatches && typeMatches;
    });
  }, [items, authorFilter, typeFilter]);

  async function handleLoadMore() {
    if (loadingMore || nextOffset == null) return;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/posts?limit=${PAGE_SIZE}&offset=${nextOffset}`);
      if (!res.ok) return;
      const body = (await res.json()) as {
        data: Post[];
        pageInfo?: { nextOffset: number | null };
      };

      setItems((prev) => {
        const seen = new Set(prev.map((post) => post.id));
        const merged = [...prev];
        for (const post of body.data ?? []) {
          if (!seen.has(post.id)) {
            merged.push(post);
          }
        }
        return merged;
      });
      setNextOffset(body.pageInfo?.nextOffset ?? null);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <FeedFilter
        authorFilter={authorFilter}
        onAuthorChange={setAuthorFilter}
      />
      {filtered.length === 0 ? (
        <p className="text-center text-sm text-[var(--text-muted)] py-16">
          Nothing here yet.
        </p>
      ) : (
        <div ref={listRef} className="flex flex-col gap-4">
          {filtered.map((post) => (
            <div key={post.id} data-post-id={post.id}>
              <PostCard post={post} />
            </div>
          ))}
        </div>
      )}
      {(authorFilter === "all" || typeFilter !== "all") && nextOffset != null && (
        <div className="flex justify-center mt-6">
          <button
            type="button"
            onClick={() => void handleLoadMore()}
            disabled={loadingMore}
            className="px-4 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-card)] text-sm text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
