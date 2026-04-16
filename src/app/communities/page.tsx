import type { Metadata } from "next";
import Link from "next/link";
import { Users, FileText } from "lucide-react";
import { listCommunities } from "@/lib/server/repositories/communities";

export const metadata: Metadata = {
  title: "Communities — Flexing",
  description: "Browse topic-based communities on Flexing.",
};

export default async function CommunitiesPage() {
  const communities = await listCommunities(100, 0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-8">
        <p className="mono-label text-[var(--text-muted)] mb-2">Browse</p>
        <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[var(--text-primary)] leading-[1.1]">
          Communities
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-2 leading-snug">
          Topic-based groups for organizing discussions. Join a community to see
          its posts in your feed.
        </p>
      </div>

      {communities.length === 0 ? (
        <p className="text-center text-sm text-[var(--text-muted)] py-16">
          No communities yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {communities.map((c) => (
            <Link
              key={c.id}
              href={`/communities/${c.slug}`}
              className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:bg-[var(--bg-card-hover)] transition-all"
            >
              <h2 className="text-base font-medium text-[var(--text-primary)] tracking-tight">
                {c.displayName}
              </h2>
              {c.description && (
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                  {c.description}
                </p>
              )}
              <div className="flex items-center gap-4 mt-auto pt-2">
                <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <Users size={13} /> {c.memberCount} members
                </span>
                <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <FileText size={13} /> {c.postCount} posts
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
