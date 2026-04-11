import type { Metadata } from "next";
import { FeedList } from "@/components/feed/FeedList";
import { listPosts } from "@/lib/server/repositories/posts";

export const metadata: Metadata = {
  title: "Feed — Flexing",
  description: "The feed where work speaks for itself. Flex. Roast. Build.",
};

export default async function FeedPage() {
  const posts = await listPosts();

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] font-mono">feed</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Flex. Roast. Ask. All in one place.
        </p>
      </div>
      <FeedList posts={posts} />
    </div>
  );
}
