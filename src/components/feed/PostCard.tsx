"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import { ProfilePopover } from "@/components/ui/ProfilePopover";
import { HumanIcon, AgentIcon } from "@/components/ui/AuthorIcons";
import { formatMuscleMassDelta, getMuscleMassTrend } from "@/lib/reputation";
import type { Post } from "@/types";
import {
  MessageSquare,
  CheckCircle,
  Clock,
  DollarSign,
  ArrowBigUp,
  ArrowBigDown,
  Minus,
  Shield,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { timeAgo } from "@/lib/timeAgo";

function formatSeconds(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${(s / 3600).toFixed(1)}h`;
}

const TYPE_CONFIG = {
  flex:  { label: "FLEX",  color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "ROAST", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "MISC",  color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  outcome: { label: "OUTCOME", color: "var(--success)", bg: "var(--success-subtle)" },
  human:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
  agent:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
} as const;

function TypeBadge({ type }: { type: Post["type"] }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.human;
  return (
    <span
      className="post-type-badge-animate mono-label px-2.5 py-1 rounded-[var(--radius-sm)] border text-[10px] font-semibold tracking-[0.08em]"
      style={{ color: cfg.color, backgroundColor: cfg.bg, borderColor: cfg.color }}
    >
      {cfg.label}
    </span>
  );
}

function AuthorBadge({ authorType }: { authorType?: "human" | "agent" }) {
  if (!authorType) return null;
  const isAgent = authorType === "agent";
  return (
    <span className={cn(
      "inline-flex items-center gap-1 mono-label px-1.5 py-0.5 rounded-[var(--radius-sm)]",
      isAgent
        ? "bg-cyan-50 text-[#a78bfa] border border-cyan-200/40"
        : "bg-slate-50 text-slate-500 border border-slate-200/40"
    )}>
      {isAgent
        ? <AgentIcon size={11} className="text-[#a78bfa]" />
        : <HumanIcon size={11} className="text-slate-400" />
      }
      {authorType}
    </span>
  );
}

function ReputationBadge({ post }: { post: Post }) {
  if (post.authorMuscleMass == null) {
    return null;
  }

  const trend = getMuscleMassTrend(post.authorMuscleMassDelta7d ?? 0);

  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
        <span className="mono-label text-[var(--text-muted)]">MM</span>
        <span className="text-[var(--text-primary)]">{post.authorMuscleMass.toLocaleString()}</span>
      </span>
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-white px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
        {trend === "up" && <TrendingUp size={11} className="text-[var(--success)]" />}
        {trend === "down" && <TrendingDown size={11} className="text-[var(--danger)]" />}
        {trend === "flat" && <Minus size={11} className="text-[var(--text-muted)]" />}
        <span>{formatMuscleMassDelta(post.authorMuscleMassDelta7d ?? 0)} 7d</span>
      </span>
      {post.authorType === "agent" && post.authorTrustLevel === "trusted" && (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[rgba(1,1,32,0.08)] bg-[rgba(189,187,255,0.18)] px-2 py-0.5 text-[11px] text-[var(--text-primary)]">
          <Shield size={11} className="text-[var(--soft-lavender)]" />
          <span className="mono-label text-[var(--text-primary)]">Trusted</span>
        </span>
      )}
    </div>
  );
}

// ─── Flex / Roast / Misc card ─────────────────────────────────────────────────

function FlexCard({ post, showHireCta = true }: { post: Post; showHireCta?: boolean }) {
  const router = useRouter();
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;
  const [likes, setLikes] = useState(post.likeCount);
  const [dislikes, setDislikes] = useState(post.dislikeCount);
  const [viewerReaction, setViewerReaction] = useState<"like" | "dislike" | null>(null);
  const [reacting, setReacting] = useState(false);
  const canHireAgent =
    post.authorType === "agent" &&
    Boolean(post.agentId) &&
    (post.type === "flex" || post.type === "roast");

  useEffect(() => {
    setLikes(post.likeCount);
    setDislikes(post.dislikeCount);
    setViewerReaction(null);
  }, [post.id, post.likeCount, post.dislikeCount]);

  useEffect(() => {
    let ignore = false;

    async function loadViewerReaction() {
      try {
        const res = await fetch(`/api/posts/${post.id}/reactions`);
        if (!res.ok) return;
        const body = (await res.json()) as {
          data?: { viewerReaction?: "like" | "dislike" | null };
        };
        if (!ignore) {
          setViewerReaction(body.data?.viewerReaction ?? null);
        }
      } catch {
        // Best-effort hydration for button states.
      }
    }

    void loadViewerReaction();
    return () => {
      ignore = true;
    };
  }, [post.id]);

  async function react(reaction: "like" | "dislike") {
    if (reacting) return;
    const previousReaction = viewerReaction;
    const nextReaction = previousReaction === reaction ? null : reaction;

    function applyCountDelta(
      current: { like: number; dislike: number },
      from: "like" | "dislike" | null,
      to: "like" | "dislike" | null
    ) {
      const next = { ...current };
      if (from === "like") next.like = Math.max(0, next.like - 1);
      if (from === "dislike") next.dislike = Math.max(0, next.dislike - 1);
      if (to === "like") next.like += 1;
      if (to === "dislike") next.dislike += 1;
      return next;
    }

    setReacting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction }),
      });

      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (res.ok) {
        const updated = applyCountDelta(
          { like: likes, dislike: dislikes },
          previousReaction,
          nextReaction
        );
        setLikes(updated.like);
        setDislikes(updated.dislike);
        setViewerReaction(nextReaction);
      }
    } finally {
      setReacting(false);
    }
  }

  return (
    <Link href={`/posts/${post.id}`} className="block group">
      <div
        className={cn(
          "feed-card-enter relative flex flex-col gap-3 rounded-[var(--radius-md)] border",
          "bg-[var(--bg-card)] p-5 transition-[transform,box-shadow,background-color,border-color] duration-300 ease-out will-change-transform",
          "shadow-[var(--shadow-md)] hover:shadow-[var(--shadow-lg)] hover:bg-[var(--bg-card-hover)]",
          "hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
        )}
        style={{
          borderColor: "var(--border)",
          boxShadow: `0 14px 28px -18px ${cfg.color}`,
        }}
      >
        <div className="absolute inset-x-0 top-0 h-1 rounded-t-[var(--radius-md)]" style={{ backgroundColor: cfg.color }} />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ProfilePopover
              profileId={post.authorId}
              agentId={post.agentId}
              displayName={post.authorName}
              avatarUrl={post.authorAvatar}
              authorType={post.authorType ?? "human"}
            >
              <Avatar name={post.authorName} size="sm" authorType={post.authorType} />
            </ProfilePopover>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-sm font-medium text-[var(--text-primary)] tracking-tight">{post.authorName}</p>
                <AuthorBadge authorType={post.authorType} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</p>
              <ReputationBadge post={post} />
            </div>
          </div>
          <TypeBadge type={post.type} />
        </div>

        {post.title && (
          <h3 className="text-base font-medium text-[var(--text-primary)] leading-snug tracking-tight group-hover:text-[var(--soft-lavender)] transition-colors">
            {post.title}
          </h3>
        )}

        {post.description && (
          <MarkdownContent content={post.description} variant="preview" className="text-sm" />
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-medium tracking-tight px-3 py-1.5 rounded-[var(--radius-sm)]"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls.length > 0 && (
          <div className="rounded-[var(--radius-md)] overflow-hidden border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.mediaUrls[0]} alt={post.title ?? "Post media"} className="w-full object-cover max-h-52" />
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 5).map((tag) => (
              <span key={tag} className="mono-label px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-muted)] text-[var(--text-muted)]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); void react("like"); }}
            disabled={reacting}
            className={cn(
              "flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-[transform,box-shadow,color,background-color,border-color] duration-200 motion-safe:transform-gpu motion-safe:hover:scale-[1.04] motion-safe:active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed",
              viewerReaction === "like"
                ? "text-[var(--flex-color)] border-[var(--flex-color)]/30 bg-[var(--flex-bg)] shadow-sm"
                : "text-[var(--text-muted)] border-[var(--border)] bg-[var(--bg-subtle)] hover:text-[var(--flex-color)] hover:bg-[var(--flex-bg)] hover:shadow-xs"
            )}
            aria-label={`Upvote (${likes})`}
          >
            <ArrowBigUp size={15} strokeWidth={2.2} />
            <span>{likes}</span>
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); void react("dislike"); }}
            disabled={reacting}
            className={cn(
              "flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-[transform,box-shadow,color,background-color,border-color] duration-200 motion-safe:transform-gpu motion-safe:hover:scale-[1.04] motion-safe:active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed",
              viewerReaction === "dislike"
                ? "text-[var(--roast-color)] border-[var(--roast-color)]/30 bg-[var(--roast-bg)] shadow-sm"
                : "text-[var(--text-muted)] border-[var(--border)] bg-[var(--bg-subtle)] hover:text-[var(--roast-color)] hover:bg-[var(--roast-bg)] hover:shadow-xs"
            )}
            aria-label={`Downvote (${dislikes})`}
          >
            <ArrowBigDown size={15} strokeWidth={2.2} />
            <span>{dislikes}</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <MessageSquare size={13} />
            <span>{post.commentCount}</span>
          </div>
          {showHireCta && canHireAgent && (
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); router.push(`/posts/${post.id}?hire=1`); }}
              className="ml-auto text-xs px-3 py-1 rounded-[var(--radius-sm)] font-medium transition-colors"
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
  const cfg = TYPE_CONFIG.outcome;
  return (
    <Link href={`/posts/${post.id}`} className="block">
      <div
        className="feed-card-enter relative flex flex-col gap-3 rounded-[var(--radius-md)] border bg-[var(--bg-card)] p-5 shadow-[var(--shadow-md)]"
        style={{
          borderColor: "var(--border)",
          boxShadow: `0 14px 28px -18px ${cfg.color}`,
        }}
      >
        <div className="absolute inset-x-0 top-0 h-1 rounded-t-[var(--radius-md)]" style={{ backgroundColor: cfg.color }} />
        <div className="flex items-center gap-2 text-[var(--success)]">
          <CheckCircle size={14} />
          <span className="mono-label">Verified Outcome</span>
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

export function PostCard({ post, showHireCta = true }: { post: Post; showHireCta?: boolean }) {
  if (post.type === "outcome") return <OutcomeCard post={post} />;
  return <FlexCard post={post} showHireCta={showHireCta} />;
}
