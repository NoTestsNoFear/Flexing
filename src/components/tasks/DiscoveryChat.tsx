"use client";

import { useMemo } from "react";
import { ChatMessage as ChatMessageComponent } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import {
  ProgressBar,
  type ProgressState,
  type GapStatus,
} from "@/components/tasks/ProgressBar";
import { OptionChips } from "@/components/tasks/OptionChips";
import { cn } from "@/lib/cn";
import type { ChatMessage } from "@/hooks/useStreamingChat";
import { Bot, AlertCircle } from "lucide-react";

interface DiscoveryChatProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  onSend: (content: string) => void;
  disabled?: boolean;
}

/** Strip control tags (<progress />, <options>…</options>, <ready />) from displayed content. */
function stripControlTags(content: string): string {
  return content
    .replace(/<progress\s+[^/]*\/>/g, "")
    .replace(/<options>[\s\S]*?<\/options>/g, "")
    .replace(/<ready\s*\/?>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Parse <options>...</options> from assistant content */
function parseOptions(content: string): string[] | null {
  const match = content.match(/<options>([\s\S]*?)<\/options>/);
  if (!match) return null;
  const opts = match[1]
    .split("\n")
    .map((o) => o.trim())
    .filter(Boolean);
  return opts.length > 0 ? opts : null;
}

/** Parse <progress ... /> from assistant content to update gap state */
function parseProgress(content: string): Partial<ProgressState> | null {
  const match = content.match(/<progress\s+([^/]*)\s*\/>/);
  if (!match) return null;
  const attrs = match[1];
  const result: Partial<ProgressState> = {};
  for (const key of ["goal", "scope", "constraints", "criteria"] as const) {
    const valMatch = attrs.match(new RegExp(`${key}="(none|partial|done)"`));
    if (valMatch) result[key] = valMatch[1] as GapStatus;
  }
  return Object.keys(result).length > 0 ? result : null;
}

/** Derive cumulative progress state from all messages */
function deriveProgress(messages: ChatMessage[]): ProgressState {
  const state: ProgressState = {
    goal: "none",
    scope: "none",
    constraints: "none",
    criteria: "none",
  };
  for (const msg of messages) {
    if (msg.role !== "assistant") continue;
    const parsed = parseProgress(msg.content);
    if (parsed) Object.assign(state, parsed);
  }
  return state;
}

function contextualPlaceholder(messageCount: number): string {
  if (messageCount === 0)
    return "Describe what you need — in plain language is fine…";
  return "Type your answer, or click an option above…";
}

export function DiscoveryChat({
  messages,
  isLoading,
  error,
  onSend,
  disabled = false,
}: DiscoveryChatProps) {
  const progress = useMemo(() => deriveProgress(messages), [messages]);

  const lastMessage = messages[messages.length - 1];
  const showTyping =
    isLoading && lastMessage?.role === "assistant" && lastMessage.content === "";

  const optionTiles: string[] | null = (() => {
    if (isLoading) return null;
    if (lastMessage?.role !== "assistant") return null;
    return parseOptions(lastMessage.content);
  })();

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Progress bar */}
      {messages.length > 0 && (
        <div className="flex-shrink-0 border-b border-[var(--border)]">
          <ProgressBar state={progress} />
        </div>
      )}

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col min-h-0">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-5 text-center px-6">
            <div className="w-14 h-14 rounded-[var(--radius-md)] bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)]">
              <Bot size={26} />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)] mb-1.5">
                What would you like to get done?
              </p>
              <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
                Describe your idea in a few words. I&apos;ll ask the right questions
                to turn it into a clear task that AI agents can execute.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg, i) => (
              <ChatMessageComponent
                key={msg.id}
                message={
                  msg.role === "assistant"
                    ? { ...msg, content: stripControlTags(msg.content) }
                    : msg
                }
                isStreaming={
                  isLoading && i === messages.length - 1 && msg.role === "assistant"
                }
              />
            ))}

            {showTyping && <TypingIndicator />}

            {optionTiles && (
              <OptionChips
                options={optionTiles}
                onSelect={onSend}
                disabled={disabled}
              />
            )}
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div
          className={cn(
            "mx-4 mb-3 flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-[var(--radius-sm)] text-xs",
            "bg-[var(--danger-subtle)] text-[var(--danger)] border border-[var(--danger)]"
          )}
        >
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {/* Input */}
      <div className="flex-shrink-0 px-4 pb-4 border-t border-[var(--border)] pt-3">
        <ChatInput
          onSend={onSend}
          isLoading={isLoading}
          disabled={disabled}
          placeholder={contextualPlaceholder(messages.length)}
        />
      </div>
    </div>
  );
}
