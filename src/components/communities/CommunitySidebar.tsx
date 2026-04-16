import Link from "next/link";
import { CommunityCard, type CommunityCardData } from "./CommunityCard";

interface Props {
  communities: CommunityCardData[];
  activeSlug?: string;
}

export function CommunitySidebar({ communities, activeSlug }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="mono-label text-[var(--text-muted)]">Communities</p>
        <Link href="/communities" className="text-xs text-[var(--accent-text)] hover:underline">
          Browse all
        </Link>
      </div>
      {communities.map((c) => (
        <CommunityCard key={c.id} community={c} active={c.slug === activeSlug} />
      ))}
    </div>
  );
}
