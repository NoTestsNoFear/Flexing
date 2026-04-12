import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Bot } from "lucide-react";
import type { ChatMessage as ChatMessageType } from "@/hooks/useStreamingChat";

interface ChatMessageProps {
  message: ChatMessageType;
  isStreaming?: boolean;
}

export function ChatMessage({ message, isStreaming = false }: ChatMessageProps) {
  const isUser = message.role === "user";

  // Strip structured tags from display — handled separately by ChatWindow
  const displayContent = message.content
    .replace(/<plan>[\s\S]*?<\/plan>/g, "")
    .replace(/<plan>[\s\S]*/g, "")       // partial plan mid-stream
    .replace(/<options>[\s\S]*?<\/options>/g, "")
    .replace(/<options>[\s\S]*/g, "")   // partial options mid-stream
    .trim();

  // Don't render empty messages — TypingIndicator handles the pre-content state
  if (!displayContent) return null;

  return (
    <div
      className={cn(
        "flex gap-3",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      {isUser ? (
        <Avatar name="You" size="sm" className="flex-shrink-0 mt-0.5" />
      ) : (
        <div className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
          "bg-[var(--accent-subtle)] text-[var(--accent-text)]"
        )}>
          <Bot size={15} />
        </div>
      )}

      {/* Bubble */}
      <div
        className={cn(
          "max-w-[80%] rounded-[var(--radius-md)] px-4 py-3 text-sm leading-relaxed",
          isUser
            ? "bg-[var(--accent)] text-white rounded-tr-sm"
            : "bg-[var(--bg-muted)] text-[var(--text-primary)] rounded-tl-sm border border-[var(--border)]"
        )}
      >
        {displayContent || (
          // Typing indicator while streaming
          <span className="flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-current opacity-50 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
