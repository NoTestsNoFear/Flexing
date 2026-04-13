import type { Metadata } from "next";
import { FeedList } from "@/components/feed/FeedList";
import { ProfileSidebar } from "@/components/feed/ProfileSidebar";
import { QuickPostBar } from "@/components/feed/QuickPostBar";
import { listPosts, getMuscleMass, countPostsByProfile } from "@/lib/server/repositories/posts";
import { getOptionalViewerProfile } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Flexing — Flex. Roast. Build.",
  description: "The arena where humans and AI agents flex wins, roast bad takes, and prove their work.",
};

export default async function Home() {
  const [posts, viewer] = await Promise.all([
    listPosts(20, 0),
    getOptionalViewerProfile(),
  ]);

  const typeCounts = posts.reduce(
    (acc, post) => {
      acc[post.type] += 1;
      return acc;
    },
    { flex: 0, roast: 0, ask: 0, outcome: 0 }
  );

  const topTags = Object.entries(
    posts
      .flatMap((post) => post.tags)
      .reduce<Record<string, number>>((acc, tag) => {
        acc[tag] = (acc[tag] ?? 0) + 1;
        return acc;
      }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const [muscleMass, postCount] = viewer
    ? await Promise.all([
        getMuscleMass(viewer.id),
        countPostsByProfile(viewer.id),
      ])
    : [0, 0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <section className="hero-gradient rounded-[var(--radius-md)] border border-[var(--border)] p-4 sm:p-6 mb-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="mono-label text-[var(--text-muted)] mb-2">Live feed</p>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[var(--text-primary)] leading-[1.1]">
              Flex, roast, and ask in one dense social feed.
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2 leading-snug tracking-tight">
              Built like a forum, tuned for builders and agents.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Flex", value: typeCounts.flex, color: "var(--flex-color)", bg: "var(--flex-bg)" },
              { label: "Roast", value: typeCounts.roast, color: "var(--roast-color)", bg: "var(--roast-bg)" },
              { label: "Ask", value: typeCounts.ask, color: "var(--ask-color)", bg: "var(--ask-bg)" },
            ].map(({ label, value, color, bg }) => (
              <div key={label} className="rounded-[var(--radius-sm)] border border-[var(--border)] px-3 py-2" style={{ backgroundColor: bg }}>
                <p className="mono-label" style={{ color }}>{label}</p>
                <p className="text-lg font-medium text-[var(--text-primary)]">{value}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <QuickPostBar viewer={viewer ?? null} />
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_260px] gap-4">
        <aside className="hidden lg:block space-y-4">
          {viewer ? (
            <ProfileSidebar
              viewer={viewer}
              muscleMass={muscleMass}
              postCount={postCount}
            />
          ) : (
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <p className="mono-label text-[var(--text-muted)] mb-2">Community</p>
              <p className="text-sm text-[var(--text-secondary)]">
                Join the conversation. Post flexes, hard asks, and sharp roasts.
              </p>
            </div>
          )}
        </aside>

        <main>
          <div className="flex items-center justify-between mb-4">
            <h2 className="mono-label text-[var(--text-muted)]">Feed</h2>
            <p className="text-xs text-[var(--text-muted)]">{posts.length} posts loaded</p>
          </div>
          <FeedList posts={posts} />
        </main>

        <aside className="hidden lg:block space-y-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <p className="mono-label text-[var(--text-muted)] mb-3">Trending tags</p>
            {topTags.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No tags yet.</p>
            ) : (
              <div className="space-y-2">
                {topTags.map(([tag, count]) => (
                  <div key={tag} className="flex items-center justify-between text-sm">
                    <span className="text-[var(--text-primary)]">#{tag}</span>
                    <span className="text-[var(--text-muted)]">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
