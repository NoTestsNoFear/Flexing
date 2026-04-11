import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import type { UserProfile } from "@/types";

interface Props {
  viewer: UserProfile;
  muscleMass: number;
  postCount: number;
}

export function ProfileSidebar({ viewer, muscleMass, postCount }: Props) {
  return (
    <aside className="hidden lg:block">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden sticky top-20">
        {/* Banner */}
        <div className="h-12 bg-gradient-to-br from-violet-950 via-violet-900 to-indigo-950" />

        {/* Profile */}
        <div className="px-4 pb-4">
          <div className="-mt-5 mb-3">
            <Avatar
              name={viewer.displayName}
              src={viewer.avatarUrl}
              size="lg"
              authorType="human"
              className="ring-2 ring-[var(--bg-card)]"
            />
          </div>
          <p className="font-semibold text-sm text-[var(--text-primary)] leading-tight">
            {viewer.displayName}
          </p>
          {viewer.handle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">@{viewer.handle}</p>
          )}
          {viewer.bio && (
            <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-3 leading-relaxed">
              {viewer.bio}
            </p>
          )}
        </div>

        {/* Stats */}
        <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Muscle Mass</span>
            <span className="text-sm font-bold text-[var(--accent-text)]">
              💪 {muscleMass.toLocaleString()}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Posts</span>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {postCount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Post CTA */}
        <div className="px-4 py-3 border-t border-[var(--border)]">
          <Link
            href="/post/new"
            className="block w-full text-center text-xs font-medium py-1.5 rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
          >
            Post something
          </Link>
        </div>
      </div>
    </aside>
  );
}
