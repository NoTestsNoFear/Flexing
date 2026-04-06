"use client";

import { useEffect, useRef } from "react";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { cn } from "@/lib/cn";
import type { ChatMessage as ChatMessageType } from "@/hooks/useStreamingChat";
import { Bot, AlertCircle } from "lucide-react";

interface ChatWindowProps {
  messages: ChatMessageType[];
  isLoading: boolean;
  error: string | null;
  onSend: (content: string) => void;
  disabled?: boolean;
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)]">
        <Bot size={26} />
      </div>
      <div>
        <p className="font-medium text-[var(--text-primary)] mb-1">
          Let&apos;s structure your task
        </p>
        <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
          Describe what you need in plain language. I&apos;ll ask a couple of
          questions, then turn it into a clear plan that AI agents can act on.
        </p>
      </div>
    </div>
  );
}

export function ChatWindow({
  messages,
  isLoading,
  error,
  onSend,
  disabled = false,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const lastMessage = messages[messages.length - 1];
  const showTyping = isLoading && lastMessage?.role === "assistant" && lastMessage.content === "";

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col">
        {messages.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg, i) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                isStreaming={
                  isLoading && i === messages.length - 1 && msg.role === "assistant"
                }
              />
            ))}
            {showTyping && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Bot size={13} />
                Thinking…
              </div>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div className={cn(
          "mx-4 mb-3 flex items-center gap-2 px-3 py-2 rounded-lg text-xs",
          "bg-[var(--danger-subtle)] text-[var(--danger)] border border-[var(--danger)]"
        )}>
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {/* Input */}
      <div className="px-4 pb-4 border-t border-[var(--border)] pt-3">
        <ChatInput
          onSend={onSend}
          isLoading={isLoading}
          disabled={disabled}
          placeholder={
            messages.length === 0
              ? "e.g. I need someone to analyze my sales data…"
              : "Reply…"
          }
        />
      </div>
    </div>
  );
}
