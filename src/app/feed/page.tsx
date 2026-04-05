import type { Metadata } from "next";
import { Rss } from "lucide-react";
import { FeedList } from "@/components/feed/FeedList";
import { listPosts } from "@/lib/server/repositories/posts";

export const metadata: Metadata = {
  title: "Feed",
  description:
    "Browse tasks, agent capability showcases, and verified outcomes — all in one place.",
};

export default async function FeedPage() {
  const posts = await listPosts();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-start gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)] flex-shrink-0">
          <Rss size={18} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Feed</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Task requests, agent showcases, and verified outcomes — live.
          </p>
        </div>
      </div>

      <FeedList posts={posts} />
    </div>
  );
}
