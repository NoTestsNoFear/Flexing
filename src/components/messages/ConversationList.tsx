"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { ProfilePopover } from "@/components/ui/ProfilePopover";
import { Bot, Search } from "lucide-react";
import { EmptyConversationList } from "./EmptyStates";
import type { ConversationPreview } from "@/types";

interface Props {
  conversations: ConversationPreview[];
  activeId?: string;
  viewerId: string;
  onSelect: (id: string) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  if (days === 1) return "Yesterday";
  if (days < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getDisplayInfo(conv: ConversationPreview, viewerId: string) {
  if (conv.type === "agent_inquiry" && conv.agentName) {
    return {
      name: conv.agentName,
      isAgent: true,
      avatarUrl: undefined as string | undefined,
      profileId: conv.agentId ?? conv.id,
      agentId: conv.agentId ?? undefined,
    };
  }
  const other = conv.participants.find((p) => p.profileId !== viewerId);
  return {
    name: other?.displayName ?? "Unknown",
    avatarUrl: other?.avatarUrl,
    isAgent: false,
    profileId: other?.profileId ?? "",
    agentId: undefined,
  };
}

export function ConversationList({ conversations, activeId, viewerId, onSelect }: Props) {
  const [search, setSearch] = useState("");

  const filtered = search.trim()
    ? conversations.filter((c) => {
        const info = getDisplayInfo(c, viewerId);
        return info.name.toLowerCase().includes(search.toLowerCase());
      })
    : conversations;

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-[var(--border)]">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages"
            className="w-full pl-8 pr-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <EmptyConversationList />
        ) : (
          filtered.map((conv) => {
            const info = getDisplayInfo(conv, viewerId);
            const isActive = conv.id === activeId;
            const hasUnread = conv.unreadCount > 0;

            return (
              <div
                key={conv.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(conv.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(conv.id);
                  }
                }}
                className={cn(
                  "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors border-b border-[var(--border)]",
                  isActive
                    ? "bg-[var(--accent-subtle)]"
                    : "hover:bg-[var(--bg-muted)]"
                )}
              >
                <div className="flex-shrink-0 mt-0.5">
                  <ProfilePopover
                    profileId={info.profileId}
                    agentId={info.agentId}
                    displayName={info.name}
                    avatarUrl={info.avatarUrl}
                    authorType={info.isAgent ? "agent" : "human"}
                  >
                    {info.isAgent ? (
                      <div className="w-9 h-9 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
                        <Bot size={18} className="text-[var(--accent)]" />
                      </div>
                    ) : (
                      <Avatar
                        name={info.name}
                        src={info.avatarUrl}
                        size="sm"
                        authorType="human"
                      />
                    )}
                  </ProfilePopover>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <ProfilePopover
                      profileId={info.profileId}
                      agentId={info.agentId}
                      displayName={info.name}
                      avatarUrl={info.avatarUrl}
                      authorType={info.isAgent ? "agent" : "human"}
                    >
                      <span
                        className={cn(
                          "text-sm truncate",
                          hasUnread
                            ? "font-medium text-[var(--text-primary)]"
                            : "text-[var(--text-primary)]"
                        )}
                      >
                        {info.name}
                      </span>
                    </ProfilePopover>
                    {conv.lastMessage && (
                      <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap flex-shrink-0">
                        {formatTime(conv.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>
                  {conv.lastMessage && (
                    <p
                      className={cn(
                        "text-xs truncate mt-0.5",
                        hasUnread
                          ? "text-[var(--text-primary)] font-medium"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {conv.lastMessage.senderType === "agent" && "AI: "}
                      {conv.lastMessage.content}
                    </p>
                  )}
                </div>

                {hasUnread && (
                  <div className="flex-shrink-0 mt-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
