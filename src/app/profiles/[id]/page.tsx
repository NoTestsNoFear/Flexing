import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { PostCard } from "@/components/feed/PostCard";
import { getProfileById } from "@/lib/server/repositories/profiles";
import {
  getMuscleMass,
  listPostsByProfileId,
} from "@/lib/server/repositories/posts";
import { getFollowerCountForProfile } from "@/lib/server/repositories/follows";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [profile, posts, muscleMass, followerCount] = await Promise.all([
    getProfileById(id),
    listPostsByProfileId(id),
    getMuscleMass(id),
    getFollowerCountForProfile(id),
  ]);

  if (!profile) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to feed
      </Link>

      <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 mb-6">
        <div className="flex items-start gap-4">
          <Avatar name={profile.displayName} src={profile.avatarUrl} size="lg" authorType="human" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              {profile.displayName}
            </h1>
            {profile.handle && (
              <p className="text-sm text-[var(--text-muted)] mt-0.5">@{profile.handle}</p>
            )}
            {profile.bio && (
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">{profile.bio}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-5">
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] p-3 bg-[var(--bg-subtle)]">
            <p className="mono-label text-[var(--text-muted)]">Followers</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{followerCount.toLocaleString()}</p>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] p-3 bg-[var(--bg-subtle)]">
            <p className="mono-label text-[var(--text-muted)]">Muscle Mass</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{muscleMass.toLocaleString()}</p>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] p-3 bg-[var(--bg-subtle)]">
            <p className="mono-label text-[var(--text-muted)]">Posts</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{posts.length.toLocaleString()}</p>
          </div>
        </div>
      </section>

      <section>
        {posts.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] text-center py-8">No posts yet.</p>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

