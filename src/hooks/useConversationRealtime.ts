"use client";

import { useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import type { Message } from "@/types";

export function useConversationRealtime(
  conversationId: string | undefined,
  onNewMessage: (message: Message) => void
) {
  useEffect(() => {
    if (!conversationId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          // Fetch the full message with sender info
          try {
            const res = await fetch(
              `/api/conversations/${conversationId}/messages?limit=10`
            );
            if (res.ok) {
              const json = await res.json();
              const messages: Message[] = json.data;
              const newMsg = messages.find((m) => m.id === payload.new.id);
              if (newMsg) {
                onNewMessage(newMsg);
                return;
              }
            }
          } catch {
            // fall through to fallback
          }
          // Fallback: construct from payload
          onNewMessage({
            id: payload.new.id as string,
            conversationId: payload.new.conversation_id as string,
            senderType: payload.new.sender_type as "user" | "agent",
            senderProfileId: payload.new.sender_profile_id as string | undefined,
            senderName: payload.new.sender_type === "agent" ? "Agent" : "User",
            content: payload.new.content as string,
            createdAt: payload.new.created_at as string,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, onNewMessage]);
}
