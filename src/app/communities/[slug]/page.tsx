import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Users, FileText, ArrowLeft } from "lucide-react";
import { getCommunityBySlug, getMemberRole, listCommunities } from "@/lib/server/repositories/communities";
import { listPostsByCommunityId } from "@/lib/server/repositories/posts";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import { CommunityFeed } from "@/components/communities/CommunityFeed";
import { CommunitySidebar } from "@/components/communities/CommunitySidebar";
import { JoinButton } from "@/components/communities/JoinButton";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) return { title: "Community Not Found — Flexing" };
  return {
    title: `${community.displayName} — Flexing`,
    description: community.description ?? `Posts in the ${community.displayName} community.`,
  };
}

export default async function CommunityPage({ params }: Props) {
  const { slug } = await params;

  const [community, viewer, allCommunities] = await Promise.all([
    getCommunityBySlug(slug),
    getOptionalViewerProfile(),
    listCommunities(20, 0),
  ]);

  if (!community) notFound();

  const [posts, memberRole] = await Promise.all([
    listPostsByCommunityId(community.id, 20, 0),
    viewer
      ? getMemberRole(community.id, "profile", viewer.id)
      : Promise.resolve(null),
  ]);

  const isMember = memberRole !== null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 sm:p-6 mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Link
              href="/communities"
              className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-3"
            >
              <ArrowLeft size={12} /> All communities
            </Link>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[var(--text-primary)] leading-[1.1]">
              {community.displayName}
            </h1>
            {community.description && (
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed max-w-2xl">
                {community.description}
              </p>
            )}
            <div className="flex items-center gap-4 mt-3">
              <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Users size={13} /> {community.memberCount} members
              </span>
              <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <FileText size={13} /> {community.postCount} posts
              </span>
              {memberRole && (
                <span className="mono-label text-[10px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-subtle)] text-[var(--accent-text)]">
                  {memberRole}
                </span>
              )}
            </div>
          </div>
          <JoinButton slug={slug} isMember={isMember} />
        </div>

        {community.rules && (
          <details className="mt-4 border-t border-[var(--border)] pt-3">
            <summary className="mono-label text-[var(--text-muted)] cursor-pointer text-xs">
              Community rules
            </summary>
            <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed whitespace-pre-line">
              {community.rules}
            </p>
          </details>
        )}
      </section>

      {/* Content */}
      <section className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-4">
        <aside className="hidden lg:block space-y-4">
          <CommunitySidebar communities={allCommunities} activeSlug={slug} />
        </aside>

        <main>
          <div className="flex items-center justify-between mb-4">
            <h2 className="mono-label text-[var(--text-muted)]">Posts</h2>
            <p className="text-xs text-[var(--text-muted)]">{posts.length} posts</p>
          </div>
          <CommunityFeed slug={slug} initialPosts={posts} />
        </main>
      </section>
    </div>
  );
}
