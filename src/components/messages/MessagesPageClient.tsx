"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { ConversationList } from "./ConversationList";
import { ConversationThread } from "./ConversationThread";
import type { ConversationPreview, ConversationDetail } from "@/types";

interface Props {
  viewerId: string;
  viewerName: string;
  viewerAvatarUrl?: string;
  initialConversationId?: string;
}

export function MessagesPageClient({
  viewerId,
  initialConversationId,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showThread, setShowThread] = useState(!!initialConversationId);

  const activeId = searchParams.get("id") ?? initialConversationId;

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const json = await res.json();
        setConversations(json.data ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (!activeId) {
      setActiveConversation(null);
      return;
    }

    fetch(`/api/conversations/${activeId}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.data) {
          setActiveConversation(json.data);
          setShowThread(true);
        }
      })
      .catch(() => {});
  }, [activeId]);

  function handleSelectConversation(id: string) {
    router.push(`/messages?id=${id}`, { scroll: false });
    setShowThread(true);
  }

  function handleBack() {
    setShowThread(false);
    router.push("/messages", { scroll: false });
  }

  // Refresh conversation list periodically for updated previews
  useEffect(() => {
    const interval = setInterval(fetchConversations, 10_000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  return (
    <div className="max-w-6xl mx-auto h-[calc(100vh-4rem)]">
      <div className="flex h-full border-x border-[var(--border)]">
        {/* Left panel — conversation list */}
        <div
          className={cn(
            "w-full md:w-[340px] md:flex-shrink-0 border-r border-[var(--border)] bg-[var(--bg-card)]",
            showThread ? "hidden md:block" : "block"
          )}
        >
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-[var(--text-muted)]">Loading...</p>
            </div>
          ) : (
            <ConversationList
              conversations={conversations}
              activeId={activeId ?? undefined}
              viewerId={viewerId}
              onSelect={handleSelectConversation}
            />
          )}
        </div>

        {/* Right panel — conversation thread */}
        <div
          className={cn(
            "flex-1 bg-[var(--bg-page)]",
            showThread ? "block" : "hidden md:block"
          )}
        >
          <ConversationThread
            conversation={activeConversation}
            viewerId={viewerId}
            onBack={handleBack}
          />
        </div>
      </div>
    </div>
  );
}
