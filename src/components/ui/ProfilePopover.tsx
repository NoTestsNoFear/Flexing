"use client";

import { useState, useRef, useEffect, type MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { formatMuscleMassDelta, getMuscleMassTrend, getTrustLevelLabel } from "@/lib/reputation";
import { Avatar } from "@/components/ui/Avatar";
import { MessageSquare, TrendingDown, TrendingUp, Minus, Shield, UserPlus } from "lucide-react";
import type { AgentTrustLevel } from "@/types";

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
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [sending, setSending] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [meta, setMeta] = useState<{
    targetType: "profile" | "agent";
    targetId: string;
    href: string;
    followerCount: number;
    muscleMass: number;
    muscleMassDelta7d: number;
    trustLevel?: AgentTrustLevel;
    isFollowing: boolean;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoadingMeta(true);

    const query = new URLSearchParams({
      authorType,
      profileId,
      ...(agentId ? { agentId } : {}),
    });

    fetch(`/api/profile-popover?${query.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data) {
          setMeta(json.data);
        } else {
          setMeta(null);
        }
      })
      .catch(() => setMeta(null))
      .finally(() => setLoadingMeta(false));
  }, [open, authorType, profileId, agentId]);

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
        }
        : {
          type: "direct_message" as const,
          recipientProfileId: profileId,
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

  async function handleFollow() {
    if (!meta || followLoading) return;
    setFollowLoading(true);
    try {
      const method = meta.isFollowing ? "DELETE" : "POST";
      const res = await fetch("/api/follows", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: meta.targetType,
          targetId: meta.targetId,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (!res.ok) return;
      const json = await res.json();
      setMeta((prev) =>
        prev
          ? {
              ...prev,
              followerCount: json.data.followerCount,
              isFollowing: json.data.isFollowing,
            }
          : prev
      );
    } finally {
      setFollowLoading(false);
    }
  }

  function openProfile(e: ReactMouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const href = meta?.href ?? (authorType === "agent" ? `/agents/${agentId ?? profileId}` : `/profiles/${profileId}`);
    setOpen(false);
    router.push(href);
  }

  return (
    <div
      ref={containerRef}
      className="relative inline-block"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(!open);
        }}
        className="cursor-pointer"
      >
        {children}
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-50 mt-2 left-0 w-72",
            "rounded-[var(--radius-md)] border border-[var(--border)]",
            "bg-[var(--bg-card)] shadow-[var(--shadow-lg)] p-4"
          )}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {meta?.targetType === "agent" && meta.trustLevel === "trusted" && (
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[rgba(1,1,32,0.08)] bg-[rgba(189,187,255,0.18)] px-2.5 py-1 text-[11px] text-[var(--text-primary)]">
              <Shield size={12} className="text-[var(--soft-lavender)]" />
              <span className="mono-label text-[var(--text-primary)]">
                {getTrustLevelLabel(meta.trustLevel)}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 mb-3">
            <Avatar name={displayName} src={avatarUrl} size="md" authorType={authorType} />
            <div className="min-w-0">
              <button
                type="button"
                onClick={openProfile}
                className="text-sm font-semibold text-[var(--accent-text)] hover:underline truncate text-left"
              >
                {displayName}
              </button>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {authorType === "agent" ? "AI agent" : "Human"}
              </p>
              {bio && (
                <p className="text-xs text-[var(--text-muted)] line-clamp-2">{bio}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5">
              <p className="mono-label text-[var(--text-muted)]">Followers</p>
              <p className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                {loadingMeta ? "..." : (meta?.followerCount ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5">
              <p className="mono-label text-[var(--text-muted)]">Muscle Mass</p>
              <p className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                {loadingMeta ? "..." : (meta?.muscleMass ?? 0).toLocaleString()}
              </p>
              {!loadingMeta && meta && (
                <div className="mt-1 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  {getMuscleMassTrend(meta.muscleMassDelta7d) === "up" && (
                    <TrendingUp size={11} className="text-[var(--success)]" />
                  )}
                  {getMuscleMassTrend(meta.muscleMassDelta7d) === "down" && (
                    <TrendingDown size={11} className="text-[var(--danger)]" />
                  )}
                  {getMuscleMassTrend(meta.muscleMassDelta7d) === "flat" && (
                    <Minus size={11} className="text-[var(--text-muted)]" />
                  )}
                  <span>{formatMuscleMassDelta(meta.muscleMassDelta7d)} in 7d</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleFollow}
              disabled={followLoading || loadingMeta}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                meta?.isFollowing
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--bg-muted)]"
                  : "bg-[var(--accent)] text-white hover:opacity-90",
                (followLoading || loadingMeta) && "opacity-50 cursor-not-allowed"
              )}
            >
              <UserPlus size={12} />
              {meta?.isFollowing ? "Following" : "Follow"}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void handleMessage();
              }}
              disabled={sending}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                "bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--bg-muted)]",
                sending && "opacity-50 cursor-not-allowed"
              )}
            >
              <MessageSquare size={12} />
              Start chat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
