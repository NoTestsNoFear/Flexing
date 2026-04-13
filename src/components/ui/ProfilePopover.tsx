"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { MessageSquare, User } from "lucide-react";

interface Props {
  profileId: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  authorType?: "human" | "agent";
  children: React.ReactNode;
}

export function ProfilePopover({
  profileId,
  displayName,
  avatarUrl,
  bio,
  authorType = "human",
  children,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  async function handleMessage() {
    setSending(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "direct_message",
          recipientProfileId: profileId,
          message: "Hi!",
        }),
      });

      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (res.ok) {
        const json = await res.json();
        setOpen(false);
        router.push(`/messages?id=${json.data.conversationId}`);
      }
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative inline-block"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="cursor-pointer"
      >
        {children}
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-50 mt-2 left-0 w-64",
            "rounded-[var(--radius-md)] border border-[var(--border)]",
            "bg-[var(--bg-card)] shadow-[var(--shadow-lg)] p-4"
          )}
        >
          <div className="flex items-center gap-3 mb-3">
            <Avatar name={displayName} src={avatarUrl} size="md" authorType={authorType} />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {displayName}
              </p>
              {bio && (
                <p className="text-xs text-[var(--text-muted)] line-clamp-2">{bio}</p>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleMessage}
              disabled={sending}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                "bg-[var(--accent)] text-white hover:opacity-90",
                sending && "opacity-50 cursor-not-allowed"
              )}
            >
              <MessageSquare size={12} />
              Message
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`/account`);
              }}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                "border border-[var(--border)] text-[var(--text-primary)]",
                "hover:bg-[var(--bg-muted)]"
              )}
            >
              <User size={12} />
              View Profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
