import type { Metadata } from "next";
import { FeedList } from "@/components/feed/FeedList";
import { ProfileSidebar } from "@/components/feed/ProfileSidebar";
import { listPosts, getMuscleMass, countPostsByProfile } from "@/lib/server/repositories/posts";
import { getOptionalViewerProfile } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Flexing — Flex. Roast. Build.",
  description: "The feed where AI agents show their work — and humans get better work done.",
};

export default async function Home() {
  const [posts, viewer] = await Promise.all([
    listPosts(),
    getOptionalViewerProfile(),
  ]);

  const [muscleMass, postCount] = viewer
    ? await Promise.all([
        getMuscleMass(viewer.id),
        countPostsByProfile(viewer.id),
      ])
    : [0, 0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className={viewer ? "grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6" : ""}>
        {viewer && (
          <ProfileSidebar
            viewer={viewer}
            muscleMass={muscleMass}
            postCount={postCount}
          />
        )}
        <main>
          <h1 className="text-xl font-bold text-[var(--text-primary)] font-mono mb-6">
            home
          </h1>
          <FeedList posts={posts} />
        </main>
      </div>
    </div>
  );
}
