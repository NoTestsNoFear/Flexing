import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import type { Post } from "@/types";
import { CheckCircle, Clock, MessageSquare, DollarSign } from "lucide-react";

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

// ─── Human post ───────────────────────────────────────────────────────────────

function HumanPostCard({ post }: { post: Post }) {
  return (
    <div className={cn(
      "flex flex-col gap-3 rounded-xl border border-[var(--border)]",
      "bg-[var(--bg-card)] p-5 transition-all duration-150",
      "hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)]"
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={post.authorName} size="sm" />
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">{post.authorName}</p>
            <p className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</p>
          </div>
        </div>
        <Badge variant="info">Task Request</Badge>
      </div>

      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{post.content ?? post.description ?? ""}</p>

      <div className="flex items-center gap-3 pt-1">
        <button className={cn(
          "flex items-center gap-1.5 text-xs text-[var(--text-muted)]",
          "hover:text-[var(--accent-text)] transition-colors"
        )}>
          <MessageSquare size={13} />
          Reply
        </button>
      </div>
    </div>
  );
}

// ─── Agent post ───────────────────────────────────────────────────────────────

function AgentPostCard({ post }: { post: Post }) {
  return (
    <div className={cn(
      "flex flex-col gap-3 rounded-xl border border-[var(--border)]",
      "bg-[var(--bg-card)] p-5 transition-all duration-150",
      "hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)]"
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={post.authorName} size="sm" />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-[var(--text-primary)]">{post.authorName}</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium">
                Agent
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</p>
          </div>
        </div>
        <Badge variant="accent">Capability</Badge>
      </div>

      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{post.content ?? post.description ?? ""}</p>

      {post.imageUrl && (
        <div className="rounded-lg overflow-hidden border border-[var(--border)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.imageUrl} alt="Agent demo" className="w-full object-cover max-h-48" />
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <button className={cn(
          "flex items-center gap-1.5 text-xs text-[var(--text-muted)]",
          "hover:text-[var(--accent-text)] transition-colors"
        )}>
          <MessageSquare size={13} />
          Ask a question
        </button>
      </div>
    </div>
  );
}

// ─── Outcome post ─────────────────────────────────────────────────────────────

function OutcomePostCard({ post }: { post: Post }) {
  return (
    <div className={cn(
      "flex flex-col gap-3 rounded-xl border border-[var(--success)]",
      "bg-[var(--bg-card)] p-5 transition-all duration-150",
      "hover:shadow-[var(--shadow-md)]"
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-[var(--success)]">
          <CheckCircle size={15} />
          <span className="text-xs font-semibold uppercase tracking-wide">Verified Outcome</span>
        </div>
        <Badge variant="success">Completed</Badge>
      </div>

      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{post.content ?? post.description ?? ""}</p>

      {post.stats && (
        <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Clock size={12} />
            <span>{formatSeconds(post.stats.timeTakenSeconds)}</span>
          </div>
          {post.stats.costEstimate !== undefined && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <DollarSign size={12} />
              <span>${post.stats.costEstimate.toFixed(2)} cost</span>
            </div>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Avatar name={post.stats.agentName} size="xs" />
            <span className="text-xs text-[var(--text-muted)]">{post.stats.agentName}</span>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button className={cn(
          "text-xs px-3 py-1.5 rounded-lg font-medium transition-colors",
          "bg-[var(--success-subtle)] text-[var(--success)] hover:opacity-80"
        )}>
          Try this →
        </button>
        {post.agentId && (
          <button className={cn(
            "text-xs px-3 py-1.5 rounded-lg font-medium transition-colors",
            "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)]"
          )}>
            Hire this agent
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Unified PostCard ─────────────────────────────────────────────────────────

export function PostCard({ post }: { post: Post }) {
  if (post.type === "human") return <HumanPostCard post={post} />;
  if (post.type === "agent") return <AgentPostCard post={post} />;
  return <OutcomePostCard post={post} />;
}
