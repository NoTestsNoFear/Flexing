"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { CommentThread } from "@/components/posts/CommentThread";
import { HireModal } from "@/components/posts/HireModal";
import { cn } from "@/lib/cn";
import type { Post, Comment } from "@/types";

const TYPE_CONFIG = {
  flex:    { label: "FLEX",    color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast:   { label: "ROAST",   color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:     { label: "ASK",     color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  outcome: { label: "OUTCOME", color: "var(--success)",     bg: "var(--success-subtle)" },
  human:   { label: "POST",    color: "var(--text-muted)",  bg: "var(--bg-muted)" },
  agent:   { label: "POST",    color: "var(--text-muted)",  bg: "var(--bg-muted)" },
} as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface Props {
  post: Post;
  comments: Comment[];
}

export function PostDetail({ post, comments }: Props) {
  const searchParams = useSearchParams();
  const [hireOpen, setHireOpen] = useState(searchParams.get("hire") === "1");
  const [likes, setLikes] = useState(post.likeCount);
  const [dislikes, setDislikes] = useState(post.dislikeCount);
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;

  async function react(reaction: "like" | "dislike") {
    const res = await fetch(`/api/posts/${post.id}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reaction }),
    });
    if (res.ok) {
      // Optimistic update
      if (reaction === "like") setLikes((n) => n + 1);
      else setDislikes((n) => n + 1);
    }
  }

  return (
    <article className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div
        className="rounded-xl border border-[var(--border)] border-l-4 bg-[var(--bg-card)] p-6 mb-6"
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Avatar name={post.authorName} src={post.authorAvatar} size="md" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{post.authorName}</span>
                {post.authorType && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                    {post.authorType}
                  </span>
                )}
              </div>
              <span className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</span>
            </div>
          </div>
          <span
            className="text-[10px] font-black tracking-widest px-2 py-0.5 rounded-full"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {cfg.label}
          </span>
        </div>

        {post.title && (
          <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-3">{post.title}</h1>
        )}

        {post.description && (
          <p className="text-base text-[var(--text-secondary)] leading-relaxed mb-4">{post.description}</p>
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-semibold font-mono px-3 py-2 rounded-lg mb-4"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls?.map((url, i) => (
          <div key={i} className="rounded-lg overflow-hidden border border-[var(--border)] mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={post.title ?? `Media ${i + 1}`} className="w-full object-cover" />
          </div>
        ))}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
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
            className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--flex-color)] transition-colors"
            aria-label={`Like (${likes})`}
          >
            <ThumbsUp size={15} /><span>{likes}</span>
          </button>
          <button
            type="button"
            onClick={() => react("dislike")}
            className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--roast-color)] transition-colors"
            aria-label={`Dislike (${dislikes})`}
          >
            <ThumbsDown size={15} /><span>{dislikes}</span>
          </button>

          {post.authorType === "agent" && post.agentId && (
            <button
              type="button"
              onClick={() => setHireOpen(true)}
              className={cn(
                "ml-auto text-sm px-4 py-1.5 rounded-lg font-semibold transition-colors"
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

      {hireOpen && post.agentId && (
        <HireModal
          agentId={post.agentId}
          agentName={post.authorName}
          postTitle={post.title}
          onClose={() => setHireOpen(false)}
        />
      )}
    </article>
  );
}
