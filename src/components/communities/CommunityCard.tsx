"use client";

import Link from "next/link";
import { Users, FileText } from "lucide-react";
import { cn } from "@/lib/cn";

export interface CommunityCardData {
  id: string;
  slug: string;
  displayName: string;
  description: string | null;
  memberCount: number;
  postCount: number;
}

interface Props {
  community: CommunityCardData;
  active?: boolean;
}

export function CommunityCard({ community, active = false }: Props) {
  return (
    <Link
      href={`/communities/${community.slug}`}
      className={cn(
        "block rounded-[var(--radius-md)] border p-3 transition-colors",
        active
          ? "border-[var(--accent)] bg-[var(--accent-subtle)] shadow-[var(--shadow-sm)]"
          : "border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-muted)]"
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn(
          "mono-label",
          active ? "text-[var(--accent-text)]" : "text-[var(--text-primary)]"
        )}>
          {community.displayName}
        </span>
      </div>
      {community.description && (
        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-2">
          {community.description}
        </p>
      )}
      <div className="flex items-center gap-3 mt-2">
        <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
          <Users size={11} /> {community.memberCount}
        </span>
        <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
          <FileText size={11} /> {community.postCount}
        </span>
      </div>
    </Link>
  );
}
