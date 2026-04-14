"use client";

import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { ProfilePopover } from "@/components/ui/ProfilePopover";
import { Bot } from "lucide-react";
import type { Message } from "@/types";

interface Props {
  message: Message;
  isOwnMessage: boolean;
}

export function MessageBubble({ message, isOwnMessage }: Props) {
  const isAgent = message.senderType === "agent";
  const timeStr = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div
      className={cn(
        "flex gap-2 max-w-[80%]",
        isOwnMessage ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      {!isOwnMessage && (
        <div className="flex-shrink-0 mt-1">
          {isAgent ? (
            <div className="w-7 h-7 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
              <Bot size={14} className="text-[var(--accent)]" />
            </div>
          ) : message.senderProfileId ? (
            <ProfilePopover
              profileId={message.senderProfileId}
              displayName={message.senderName}
              avatarUrl={message.senderAvatarUrl}
              authorType="human"
            >
              <Avatar
                name={message.senderName}
                src={message.senderAvatarUrl}
                size="xs"
                authorType="human"
              />
            </ProfilePopover>
          ) : (
            <Avatar
              name={message.senderName}
              src={message.senderAvatarUrl}
              size="xs"
              authorType="human"
            />
          )}
        </div>
      )}

      <div>
        {!isOwnMessage &&
          (isAgent || !message.senderProfileId ? (
            <p className="text-[10px] text-[var(--text-muted)] mb-0.5 px-1">
              {message.senderName}
              {isAgent && (
                <span className="ml-1 text-[var(--accent)] font-medium">AI</span>
              )}
            </p>
          ) : (
            <ProfilePopover
              profileId={message.senderProfileId}
              displayName={message.senderName}
              avatarUrl={message.senderAvatarUrl}
              authorType="human"
            >
              <p className="text-[10px] text-[var(--text-muted)] mb-0.5 px-1">
                {message.senderName}
              </p>
            </ProfilePopover>
          ))}
        <div
          className={cn(
            "px-3 py-2 rounded-[var(--radius-md)] text-sm leading-relaxed",
            isOwnMessage
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--bg-subtle)] border border-[var(--border)] text-[var(--text-primary)]"
          )}
        >
          {message.content}
        </div>
        <p
          className={cn(
            "text-[10px] text-[var(--text-muted)] mt-0.5 px-1",
            isOwnMessage ? "text-right" : ""
          )}
        >
          {timeStr}
        </p>
      </div>
    </div>
  );
}
