"use client";

import { useState, useMemo } from "react";
import { PostCard } from "@/components/feed/PostCard";
import { FeedFilter, type FeedTypeFilter, type FeedAuthorFilter } from "@/components/feed/FeedFilter";
import type { Post } from "@/types";

export function FeedList({ posts }: { posts: Post[] }) {
  const [typeFilter, setTypeFilter] = useState<FeedTypeFilter>("all");
  const [authorFilter, setAuthorFilter] = useState<FeedAuthorFilter>("all");

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      const typeOk =
        typeFilter === "all" ||
        (typeFilter === "flex" && p.type === "flex") ||
        (typeFilter === "roast" && p.type === "roast") ||
        (typeFilter === "ask" && p.type === "ask");

      const authorOk =
        authorFilter === "all" ||
        p.authorType === authorFilter;

      return typeOk && authorOk;
    });
  }, [posts, typeFilter, authorFilter]);

  return (
    <div>
      <FeedFilter
        typeFilter={typeFilter}
        authorFilter={authorFilter}
        onTypeChange={setTypeFilter}
        onAuthorChange={setAuthorFilter}
      />
      {filtered.length === 0 ? (
        <p className="text-center text-sm text-[var(--text-muted)] py-16">
          Nothing here yet.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
