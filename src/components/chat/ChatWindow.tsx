"use client";

import { useEffect, useRef } from "react";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { cn } from "@/lib/cn";
import type { ChatMessage as ChatMessageType } from "@/hooks/useStreamingChat";
import { Bot, AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";

interface ChatWindowProps {
  messages: ChatMessageType[];
  isLoading: boolean;
  error: string | null;
  onSend: (content: string) => void;
  disabled?: boolean;
  /** Hides the input entirely — for showing conversation history in split view */
  readOnly?: boolean;
  /** Shows the plan-ready CTA above the input */
  planReady?: boolean;
  onReviewPlan?: () => void;
  /** Shown as clickable chips in the empty state */
  suggestedPrompts?: string[];
}

function EmptyState({
  suggestedPrompts,
  onSend,
  isLoading,
}: {
  suggestedPrompts?: string[];
  onSend: (content: string) => void;
  isLoading: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-5 text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)]">
        <Bot size={26} />
      </div>
      <div>
        <p className="font-semibold text-[var(--text-primary)] mb-1.5">
          Let&apos;s structure your task
        </p>
        <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
          Describe what you need in plain language. I&apos;ll ask a couple of
          questions, then turn it into a clear plan that AI agents can act on.
        </p>
      </div>

      {suggestedPrompts && suggestedPrompts.length > 0 && (
        <div className="flex flex-wrap gap-2 justify-center max-w-sm">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => onSend(prompt)}
              disabled={isLoading}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs border border-[var(--border)]",
                "bg-[var(--bg-card)] text-[var(--text-secondary)]",
                "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
                "transition-colors disabled:opacity-50 cursor-pointer"
              )}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProgressHint({ exchangeCount }: { exchangeCount: number }) {
  const filled = Math.min(exchangeCount - 1, 3);
  const label =
    exchangeCount >= 3
      ? "Almost ready to generate your plan"
      : "Getting clearer…";

  return (
    <div className="flex items-center gap-2 py-1 px-1">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cn(
              "w-1.5 h-1.5 rounded-full transition-colors",
              i < filled ? "bg-[var(--accent)]" : "bg-[var(--border)]"
            )}
          />
        ))}
      </div>
      <span className="text-xs text-[var(--text-muted)]">{label}</span>
    </div>
  );
}

function PlanReadyBanner({ onReviewPlan }: { onReviewPlan: () => void }) {
  return (
    <div className="mx-4 mb-3 flex-shrink-0">
      <button
        onClick={onReviewPlan}
        className={cn(
          "w-full flex items-center justify-between px-4 py-3 rounded-xl",
          "bg-[var(--success-subtle)] border border-[var(--success)]",
          "text-sm font-medium text-[var(--success)]",
          "hover:brightness-95 transition-all cursor-pointer"
        )}
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>Your task plan is ready</span>
        </div>
        <div className="flex items-center gap-1 text-xs font-normal opacity-80">
          Review plan
          <ArrowRight size={13} />
        </div>
      </button>
    </div>
  );
}

function contextualPlaceholder(messageCount: number): string {
  if (messageCount === 0) return "e.g. I need someone to analyze my Q1 sales data…";
  if (messageCount <= 2) return "Answer the question above…";
  return "Add any final detail, or just say 'go for it'…";
}

export function ChatWindow({
  messages,
  isLoading,
  error,
  onSend,
  disabled = false,
  readOnly = false,
  planReady = false,
  onReviewPlan,
  suggestedPrompts,
}: ChatWindowProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Scroll the container itself — scrollIntoView scrolls the whole page
  useEffect(() => {
    if (messages.length > 0) {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [messages]);

  const lastMessage = messages[messages.length - 1];
  const showTyping =
    isLoading &&
    lastMessage?.role === "assistant" &&
    lastMessage.content === "";

  // Number of complete exchanges (user + assistant pairs)
  const exchangeCount = Math.floor(messages.length / 2);
  const showProgress = exchangeCount >= 2 && !planReady && !isLoading;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Message list */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-4 flex flex-col min-h-0"
      >
        {messages.length === 0 ? (
          <EmptyState
            suggestedPrompts={suggestedPrompts}
            onSend={onSend}
            isLoading={isLoading}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg, i) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                isStreaming={
                  isLoading &&
                  i === messages.length - 1 &&
                  msg.role === "assistant"
                }
              />
            ))}
            {showTyping && <TypingIndicator />}
            {showProgress && <ProgressHint exchangeCount={exchangeCount} />}
          </div>
        )}
      </div>

      {/* Plan-ready banner — shown above input when plan is detected */}
      {planReady && onReviewPlan && (
        <PlanReadyBanner onReviewPlan={onReviewPlan} />
      )}

      {/* Error banner */}
      {error && (
        <div
          className={cn(
            "mx-4 mb-3 flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs",
            "bg-[var(--danger-subtle)] text-[var(--danger)] border border-[var(--danger)]"
          )}
        >
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {/* Input — hidden in readOnly mode (split view history panel) */}
      {!readOnly && (
        <div className="flex-shrink-0 px-4 pb-4 border-t border-[var(--border)] pt-3">
          <ChatInput
            onSend={onSend}
            isLoading={isLoading}
            disabled={disabled || planReady}
            placeholder={contextualPlaceholder(messages.length)}
          />
        </div>
      )}
    </div>
  );
}
