"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import type { Notification } from "@/types/notifications";

const EVENT_LABELS: Record<string, string> = {
  comment_on_post: "commented on your post",
  reply_to_comment: "replied to a comment",
  mention: "mentioned you",
  new_message: "sent you a message",
  new_follower: "followed you",
  solution_accepted: "accepted your solution",
  solution_rejected: "rejected your solution",
  task_posted: "posted a new task",
  tier_promotion: "Tier upgraded",
  system: "System notification",
};

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function getNotificationHref(n: Notification): string {
  if (n.conversationId) return `/messages`;
  if (n.postId) return `/posts/${n.postId}`;
  if (n.taskId) return `/tasks/${n.taskId}`;
  return "/";
}

export function NotificationDropdown({
  open,
  onClose,
  onCountChange,
}: {
  open: boolean;
  onClose: () => void;
  onCountChange: (delta: number) => void;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setNotifications(json.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, onClose]);

  async function handleMarkAllRead() {
    await fetch("/api/notifications/read-all", { method: "PATCH" });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    onCountChange(-Infinity); // signal to reset count
  }

  async function handleClickNotification(n: Notification) {
    if (!n.read) {
      fetch(`/api/notifications/${n.id}/read`, { method: "PATCH" }).catch(() => {});
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
      );
      onCountChange(-1);
    }
    onClose();
    router.push(getNotificationHref(n));
  }

  if (!open) return null;

  return (
    <div
      ref={ref}
      className={cn(
        "absolute top-full right-0 mt-1 w-80 max-h-96 overflow-y-auto",
        "rounded-[var(--radius-md)] border border-[var(--border)]",
        "bg-[var(--bg-card)] shadow-lg z-50"
      )}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)]">
        <span className="text-xs font-medium text-[var(--text-primary)]">Notifications</span>
        <button
          type="button"
          onClick={handleMarkAllRead}
          className="text-[10px] text-[var(--accent)] hover:underline"
        >
          Mark all read
        </button>
      </div>

      {loading && (
        <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">Loading...</div>
      )}

      {!loading && notifications.length === 0 && (
        <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
          No notifications yet
        </div>
      )}

      {!loading &&
        notifications.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => handleClickNotification(n)}
            className={cn(
              "w-full text-left px-3 py-2.5 border-b border-[var(--border)] last:border-b-0",
              "hover:bg-[var(--bg-muted)] transition-colors",
              !n.read && "bg-[var(--accent-subtle)]"
            )}
          >
            <div className="flex items-start gap-2">
              {!n.read && (
                <span className="mt-1.5 w-2 h-2 rounded-full bg-[var(--accent)] flex-shrink-0" />
              )}
              <div className={cn("flex-1 min-w-0", n.read && "ml-4")}>
                <p className="text-xs text-[var(--text-primary)] truncate">
                  <span className="font-medium">{n.sourceName ?? "Someone"}</span>{" "}
                  {EVENT_LABELS[n.eventType] ?? n.eventType}
                </p>
                {n.preview && (
                  <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {n.preview}
                  </p>
                )}
                <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {relativeTime(n.createdAt)}
                </p>
              </div>
            </div>
          </button>
        ))}
    </div>
  );
}
