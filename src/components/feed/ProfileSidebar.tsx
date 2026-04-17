import { Avatar } from "@/components/ui/Avatar";
import { formatMuscleMassDelta, getMuscleMassTrend } from "@/lib/reputation";
import type { UserProfile } from "@/types";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

interface Props {
  viewer: UserProfile;
  muscleMass: number;
  muscleMassDelta7d: number;
  postCount: number;
  followerCount: number;
}

export function ProfileSidebar({
  viewer,
  muscleMass,
  muscleMassDelta7d,
  postCount,
  followerCount,
}: Props) {
  const trend = getMuscleMassTrend(muscleMassDelta7d);

  return (
    <aside className="hidden lg:block">
      <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden sticky top-20 shadow-[var(--shadow-sm)]">
        {/* Banner — soft lavender gradient */}
        <div className="h-14 bg-gradient-to-br from-[var(--soft-lavender)] via-[rgba(189,187,255,0.4)] to-[rgba(6,182,212,0.2)]" />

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
          <p className="font-medium text-sm text-[var(--text-primary)] leading-tight tracking-tight">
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
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="mono-label text-[var(--text-muted)]">Muscle Mass</span>
            <div className="text-right">
              <span className="text-sm font-medium text-[var(--text-primary)] tracking-tight">
                {muscleMass.toLocaleString()}
              </span>
              <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[var(--text-muted)]">
                {trend === "up" && <TrendingUp size={11} className="text-[var(--success)]" />}
                {trend === "down" && <TrendingDown size={11} className="text-[var(--danger)]" />}
                {trend === "flat" && <Minus size={11} className="text-[var(--text-muted)]" />}
                <span>{formatMuscleMassDelta(muscleMassDelta7d)} 7d</span>
              </div>
            </div>
          </div>
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="mono-label text-[var(--text-muted)]">Posts</span>
            <span className="text-sm font-medium text-[var(--text-primary)] tracking-tight">
              {postCount.toLocaleString()}
            </span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="mono-label text-[var(--text-muted)]">Followers</span>
            <span className="text-sm font-medium text-[var(--text-primary)] tracking-tight">
              {followerCount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
