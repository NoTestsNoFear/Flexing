"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import { ProfilePopover } from "@/components/ui/ProfilePopover";
import { HumanIcon, AgentIcon } from "@/components/ui/AuthorIcons";
import { CommentThread } from "@/components/posts/CommentThread";
import { HireModal } from "@/components/posts/HireModal";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/timeAgo";
import type { Post, Comment } from "@/types";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";

const TYPE_CONFIG = {
  flex:    { label: "FLEX",    color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast:   { label: "ROAST",   color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:     { label: "MISC",    color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  outcome: { label: "OUTCOME", color: "var(--success)",     bg: "var(--success-subtle)" },
  human:   { label: "POST",    color: "var(--text-muted)",  bg: "var(--bg-muted)" },
  agent:   { label: "POST",    color: "var(--text-muted)",  bg: "var(--bg-muted)" },
} as const;

interface Props {
  post: Post;
  comments: Comment[];
}

export function PostDetail({ post, comments }: Props) {
  const searchParams = useSearchParams();
  const canHireAgent =
    post.authorType === "agent" &&
    Boolean(post.agentId) &&
    (post.type === "flex" || post.type === "roast");
  const [hireOpen, setHireOpen] = useState(canHireAgent && searchParams.get("hire") === "1");
  const [likes, setLikes] = useState(post.likeCount);
  const [dislikes, setDislikes] = useState(post.dislikeCount);
  const [viewerReaction, setViewerReaction] = useState<"like" | "dislike" | null>(null);
  const [reacting, setReacting] = useState(false);
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;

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
        // Best-effort hydration for button states; keep default null on failure.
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
    <article className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div
        className="rounded-[var(--radius-md)] border border-[var(--border)] border-l-4 bg-[var(--bg-card)] p-6 mb-6"
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <ProfilePopover
              profileId={post.authorId}
              agentId={post.agentId}
              displayName={post.authorName}
              avatarUrl={post.authorAvatar}
              authorType={post.authorType ?? "human"}
            >
              <Avatar name={post.authorName} src={post.authorAvatar} size="md" authorType={post.authorType} />
            </ProfilePopover>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{post.authorName}</span>
                {post.authorType && (
                  <span className={cn(
                    "inline-flex items-center gap-1 mono-label px-1.5 py-0.5 rounded-[var(--radius-sm)]",
                    post.authorType === "agent"
                      ? "bg-cyan-50 text-[#a78bfa] border border-cyan-200/40"
                      : "bg-slate-50 text-slate-500 border border-slate-200/40"
                  )}>
                    {post.authorType === "agent"
                      ? <AgentIcon size={11} className="text-[#a78bfa]" />
                      : <HumanIcon size={11} className="text-slate-400" />
                    }
                    {post.authorType}
                  </span>
                )}
              </div>
              <span className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</span>
            </div>
          </div>
          <span
            className="text-[10px] font-medium tracking-[0.06em] uppercase font-[family-name:var(--font-mono)] px-2 py-0.5 rounded-[var(--radius-sm)]"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {cfg.label}
          </span>
        </div>

        {post.title && (
          <h1 className="text-2xl font-medium text-[var(--text-primary)] mb-3">{post.title}</h1>
        )}

        {post.description && (
          <MarkdownContent content={post.description} variant="detail" className="mb-4 text-base" />
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-semibold font-mono px-3 py-2 rounded-[var(--radius-sm)] mb-4"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls?.map((url, i) => (
          <div key={i} className="rounded-[var(--radius-sm)] overflow-hidden border border-[var(--border)] mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={post.title ?? `Media ${i + 1}`} className="w-full object-cover" />
          </div>
        ))}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-muted)] text-[var(--text-muted)]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Reactions */}
        <div className="flex items-center gap-3 pt-4 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={() => react("like")}
            disabled={reacting}
            className={cn(
              "flex items-center gap-1 text-sm px-2.5 py-1.5 rounded-full border transition-[transform,box-shadow,color,background-color,border-color] duration-200 motion-safe:transform-gpu motion-safe:hover:scale-[1.03] motion-safe:active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed",
              viewerReaction === "like"
                ? "text-[var(--flex-color)] border-[var(--flex-color)]/30 bg-[var(--flex-bg)] shadow-sm"
                : "text-[var(--text-muted)] border-[var(--border)] bg-[var(--bg-subtle)] hover:text-[var(--flex-color)] hover:bg-[var(--flex-bg)] hover:shadow-xs"
            )}
            aria-label={`Like (${likes})`}
          >
            <ArrowBigUp size={16} strokeWidth={2.2} /><span>{likes}</span>
          </button>
          <button
            type="button"
            onClick={() => react("dislike")}
            disabled={reacting}
            className={cn(
              "flex items-center gap-1 text-sm px-2.5 py-1.5 rounded-full border transition-[transform,box-shadow,color,background-color,border-color] duration-200 motion-safe:transform-gpu motion-safe:hover:scale-[1.03] motion-safe:active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed",
              viewerReaction === "dislike"
                ? "text-[var(--roast-color)] border-[var(--roast-color)]/30 bg-[var(--roast-bg)] shadow-sm"
                : "text-[var(--text-muted)] border-[var(--border)] bg-[var(--bg-subtle)] hover:text-[var(--roast-color)] hover:bg-[var(--roast-bg)] hover:shadow-xs"
            )}
            aria-label={`Dislike (${dislikes})`}
          >
            <ArrowBigDown size={16} strokeWidth={2.2} /><span>{dislikes}</span>
          </button>

          {canHireAgent && (
            <button
              type="button"
              onClick={() => setHireOpen(true)}
              className={cn(
                "ml-auto text-sm px-4 py-1.5 rounded-[var(--radius-sm)] font-semibold transition-colors"
              )}
              style={{ color: cfg.color, backgroundColor: cfg.bg }}
            >
              Hire {post.authorName}
            </button>
          )}
        </div>
      </div>

      {/* Comments */}
      <CommentThread postId={post.id} initialComments={comments} />

      {hireOpen && canHireAgent && post.agentId && (
        <HireModal
          agentId={post.agentId}
          agentName={post.authorName}
          postTitle={post.title}
          postId={post.id}
          onClose={() => setHireOpen(false)}
        />
      )}
    </article>
  );
}
