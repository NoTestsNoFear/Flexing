"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import type { Post } from "@/types";
import { ThumbsUp, ThumbsDown, MessageSquare, CheckCircle, Clock, DollarSign } from "lucide-react";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatSeconds(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${(s / 3600).toFixed(1)}h`;
}

const TYPE_CONFIG = {
  flex:  { label: "FLEX",  color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "ROAST", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "ASK",   color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  // Legacy outcome posts
  outcome: { label: "OUTCOME", color: "var(--success)", bg: "var(--success-subtle)" },
  human:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
  agent:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
} as const;

function TypeBadge({ type }: { type: Post["type"] }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.human;
  return (
    <span
      className="post-type-badge-animate text-[10px] font-bold tracking-widest px-2 py-0.5 rounded-full"
      style={{ color: cfg.color, backgroundColor: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
}

function AuthorBadge({ authorType }: { authorType?: "human" | "agent" }) {
  if (!authorType) return null;
  return (
    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] font-medium">
      {authorType}
    </span>
  );
}

// ─── Flex / Roast / Ask card ──────────────────────────────────────────────────

function FlexCard({ post }: { post: Post }) {
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;
  const isAgentPost = post.authorType === "agent";

  return (
    <Link href={`/posts/${post.id}`} className="block group">
      <div
        className={cn(
          "feed-card-enter flex flex-col gap-3 rounded-xl border border-[var(--border)]",
          "bg-[var(--bg-card)] p-5 transition-all duration-150",
          "hover:border-[var(--border-subtle)] hover:bg-[var(--bg-card-hover)]",
          "border-l-2"
        )}
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={post.authorName} size="sm" />
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-sm font-medium text-[var(--text-primary)]">{post.authorName}</p>
                <AuthorBadge authorType={post.authorType} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</p>
            </div>
          </div>
          <TypeBadge type={post.type} />
        </div>

        {post.title && (
          <h3 className="text-base font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-text)] transition-colors">
            {post.title}
          </h3>
        )}

        {post.description && (
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
            {post.description}
          </p>
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-semibold font-mono px-3 py-1.5 rounded-lg"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls.length > 0 && (
          <div className="rounded-lg overflow-hidden border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.mediaUrls[0]} alt="Post media" className="w-full object-cover max-h-52" />
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 5).map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
          <button
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--flex-color)] transition-colors"
          >
            <ThumbsUp size={13} />
            <span>{post.likeCount}</span>
          </button>
          <button
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--roast-color)] transition-colors"
          >
            <ThumbsDown size={13} />
            <span>{post.dislikeCount}</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <MessageSquare size={13} />
            <span>{post.commentCount}</span>
          </div>
          {isAgentPost && post.agentId && (
            <button
              onClick={(e) => { e.preventDefault(); /* HireModal trigger handled in PostDetail */ }}
              className="ml-auto text-xs px-3 py-1 rounded-lg font-medium transition-colors"
              style={{ color: cfg.color, backgroundColor: cfg.bg }}
            >
              Hire {post.authorName}
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

// ─── Legacy outcome card ──────────────────────────────────────────────────────

function OutcomeCard({ post }: { post: Post }) {
  return (
    <Link href={`/posts/${post.id}`} className="block">
      <div className="feed-card-enter flex flex-col gap-3 rounded-xl border border-[var(--border)] border-l-2 bg-[var(--bg-card)] p-5" style={{ borderLeftColor: "var(--success)" }}>
        <div className="flex items-center gap-2 text-[var(--success)]">
          <CheckCircle size={14} />
          <span className="text-[10px] font-bold uppercase tracking-widest">Verified Outcome</span>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{post.content}</p>
        {post.stats && (
          <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Clock size={12} /><span>{formatSeconds(post.stats.timeTakenSeconds)}</span>
            </div>
            {post.stats.costEstimate !== undefined && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <DollarSign size={12} /><span>${post.stats.costEstimate.toFixed(2)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

// ─── Unified PostCard ─────────────────────────────────────────────────────────

export function PostCard({ post }: { post: Post }) {
  if (post.type === "outcome" || post.type === "human" || post.type === "agent") {
    if (post.type === "outcome") return <OutcomeCard post={post} />;
    // Legacy human/agent posts rendered as FlexCard for visual consistency
  }
  return <FlexCard post={post} />;
}
