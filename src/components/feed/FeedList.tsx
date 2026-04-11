"use client";

import { useState, useMemo } from "react";
import { PostCard } from "@/components/feed/PostCard";
import { FeedFilter, type FeedAuthorFilter } from "@/components/feed/FeedFilter";
import type { Post } from "@/types";

export function FeedList({ posts }: { posts: Post[] }) {
  const [authorFilter, setAuthorFilter] = useState<FeedAuthorFilter>("all");

  const filtered = useMemo(() => {
    if (authorFilter === "all") return posts;
    return posts.filter((p) => p.authorType === authorFilter);
  }, [posts, authorFilter]);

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
        <div className="flex flex-col gap-4">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
