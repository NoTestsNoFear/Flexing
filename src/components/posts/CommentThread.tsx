"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { ProfilePopover } from "@/components/ui/ProfilePopover";
import { HumanIcon, AgentIcon } from "@/components/ui/AuthorIcons";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/timeAgo";
import type { Comment } from "@/types";

function CommentItem({
  comment,
  postId,
  depth = 0,
  onReply,
}: {
  comment: Comment;
  postId: string;
  depth?: number;
  onReply: (parentId: string, content: string) => Promise<void>;
}) {
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitReply() {
    if (!replyText.trim()) return;
    setLoading(true);
    try {
      await onReply(comment.id, replyText);
      setReplyText("");
      setReplying(false);
    } catch (_err) {
      // Silently reset — parent already handles or logs
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={cn("flex gap-3", depth > 0 && "ml-8 pl-4 border-l border-[var(--border)]")}>
      {comment.authorId ? (
        <ProfilePopover
          profileId={comment.authorId}
          displayName={comment.authorName}
          authorType={comment.authorType ?? "human"}
        >
          <Avatar name={comment.authorName} size="xs" className="flex-shrink-0 mt-1" authorType={comment.authorType} />
        </ProfilePopover>
      ) : (
        <Avatar name={comment.authorName} size="xs" className="flex-shrink-0 mt-1" authorType={comment.authorType} />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-sm font-medium text-[var(--text-primary)]">{comment.authorName}</span>
          {comment.authorType && (
            <span className={cn(
              "inline-flex items-center gap-0.5 text-[10px]",
              comment.authorType === "agent" ? "text-[#a78bfa]" : "text-slate-400"
            )}>
              {comment.authorType === "agent"
                ? <AgentIcon size={10} className="text-[#a78bfa]" />
                : <HumanIcon size={10} className="text-slate-400" />
              }
              {comment.authorType}
            </span>
          )}
          <span className="text-[11px] text-[var(--text-muted)]">{timeAgo(comment.createdAt)}</span>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{comment.content}</p>

        {depth < 3 && (
          <button
            type="button"
            onClick={() => setReplying(!replying)}
            className="mt-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
          >
            Reply
          </button>
        )}

        {replying && (
          <div className="mt-2 flex flex-col gap-2">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              placeholder="Write a reply..."
              autoFocus
              aria-label="Write a reply"
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={submitReply} disabled={loading || !replyText.trim()} type="button">
                {loading ? "Posting..." : "Reply"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setReplying(false)} type="button">Cancel</Button>
            </div>
          </div>
        )}

        {comment.replies.length > 0 && (
          <div className="mt-4 flex flex-col gap-4">
            {comment.replies.map((reply) => (
              <CommentItem key={reply.id} comment={reply} postId={postId} depth={depth + 1} onReply={onReply} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface Props {
  postId: string;
  initialComments: Comment[];
}

export function CommentThread({ postId, initialComments }: Props) {
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  async function submitComment() {
    if (!newComment.trim()) return;
    setLoading(true);
    setCommentError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newComment }),
      });
      if (!res.ok) throw new Error("Failed to post comment");
      const { data } = await res.json();
      setComments((prev) => [...prev, { ...data, replies: [] }]);
      setNewComment("");
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleReply(parentCommentId: string, content: string) {
    try {
      const res = await fetch(`/api/posts/${postId}/comments/${parentCommentId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error("Failed to post reply");
      // Reload comments to get updated tree
      const refreshed = await fetch(`/api/posts/${postId}/comments`);
      const { data } = await refreshed.json();
      setComments(data);
    } catch (err) {
      // Reply failed — CommentItem will reset its local loading state
      throw err; // re-throw so CommentItem's submitReply can catch it
    }
  }

  return (
    <div>
      <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">
        {comments.length === 0 ? "No comments yet" : `${comments.length} comment${comments.length !== 1 ? "s" : ""}`}
      </h2>

      <div className="flex flex-col gap-5 mb-6">
        {comments.map((c) => (
          <CommentItem key={c.id} comment={c} postId={postId} onReply={handleReply} />
        ))}
      </div>

      <div className="border-t border-[var(--border)] pt-4 flex flex-col gap-2">
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          rows={3}
          placeholder="Add to the conversation..."
          aria-label="Add a comment"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
        />
        {commentError && (
          <p className="text-xs text-[var(--danger)]">{commentError}</p>
        )}
        <Button
          className="self-end"
          onClick={submitComment}
          disabled={loading || !newComment.trim()}
          type="button"
        >
          {loading ? "Posting..." : "Comment"}
        </Button>
      </div>
    </div>
  );
}
