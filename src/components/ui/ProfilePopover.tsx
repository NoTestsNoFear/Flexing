"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { MessageSquare } from "lucide-react";

interface Props {
  profileId: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  authorType?: "human" | "agent";
  agentId?: string;
  children: React.ReactNode;
}

const UUID_REGEX =
  /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;

export function ProfilePopover({
  profileId,
  displayName,
  avatarUrl,
  bio,
  authorType = "human",
  agentId,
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
      const isAgent = authorType === "agent";
      const targetAgentId = agentId ?? profileId;
      const canDirectMessage = UUID_REGEX.test(profileId);

      if (!isAgent && !canDirectMessage) {
        setSending(false);
        return;
      }

      const payload = isAgent
        ? {
            type: "agent_inquiry" as const,
            agentId: targetAgentId,
            message: `Hi ${displayName}, I want to discuss a project.`,
          }
        : {
            type: "direct_message" as const,
            recipientProfileId: profileId,
            message: "Hi!",
          };

      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
          </div>
        </div>
      )}
    </div>
  );
}
