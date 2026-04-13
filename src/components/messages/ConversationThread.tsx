"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/cn";
import { Send, ArrowLeft, Bot } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { MessageBubble } from "./MessageBubble";
import { EmptyThread } from "./EmptyStates";
import { useConversationRealtime } from "@/hooks/useConversationRealtime";
import type { ConversationDetail, Message } from "@/types";

interface Props {
  conversation: ConversationDetail | null;
  viewerId: string;
  onBack?: () => void;
}

export function ConversationThread({ conversation, viewerId, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      return;
    }

    setLoading(true);
    fetch(`/api/conversations/${conversation.id}/messages`)
      .then((res) => res.json())
      .then((json) => {
        setMessages(json.data ?? []);
        fetch(`/api/conversations/${conversation.id}/read`, { method: "PATCH" });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [conversation?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNewMessage = useCallback(
    (message: Message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
      if (conversation) {
        fetch(`/api/conversations/${conversation.id}/read`, { method: "PATCH" });
      }
    },
    [conversation?.id]
  );

  useConversationRealtime(conversation?.id, handleNewMessage);

  function handleTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  async function handleSend() {
    if (!conversation || !text.trim() || sending) return;

    setSending(true);
    const content = text.trim();
    setText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      const res = await fetch(`/api/conversations/${conversation.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => {
          if (prev.some((m) => m.id === json.data.id)) return prev;
          return [...prev, json.data];
        });
      }
    } catch {
      setText(content);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (!conversation) {
    return <EmptyThread />;
  }

  const isAgentInquiry = conversation.type === "agent_inquiry";
  const otherParticipant = conversation.participants.find(
    (p) => p.profileId !== viewerId
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors md:hidden"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        {isAgentInquiry ? (
          <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
            <Bot size={16} className="text-[var(--accent)]" />
          </div>
        ) : (
          <Avatar
            name={otherParticipant?.displayName ?? "Unknown"}
            src={otherParticipant?.avatarUrl}
            size="sm"
            authorType="human"
          />
        )}

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
            {isAgentInquiry ? conversation.agentName : otherParticipant?.displayName}
          </p>
          {conversation.postTitle && (
            <p className="text-[10px] text-[var(--text-muted)] truncate">
              Re: {conversation.postTitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-[var(--text-muted)]">Loading messages...</p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwnMessage={msg.senderProfileId === viewerId}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--bg-card)] p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            rows={1}
            className="flex-1 px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!text.trim() || sending}
            className={cn(
              "flex items-center justify-center w-9 h-9 rounded-[var(--radius-sm)] transition-colors",
              text.trim() && !sending
                ? "bg-[var(--accent)] text-white hover:opacity-90"
                : "bg-[var(--bg-muted)] text-[var(--text-muted)] cursor-not-allowed"
            )}
          >
            <Send size={16} />
          </button>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
          Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
