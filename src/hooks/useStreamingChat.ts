"use client";

import { useState, useCallback, useRef } from "react";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface UseStreamingChatOptions {
  api?: string;
  onFinish?: (message: ChatMessage) => void;
  onError?: (error: Error) => void;
}

interface UseStreamingChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string, mode?: "discovery" | "generate") => Promise<void>;
  reset: () => void;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function useStreamingChat({
  api = "/api/chat",
  onFinish,
  onError,
}: UseStreamingChatOptions = {}): UseStreamingChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string, mode: "discovery" | "generate" = "discovery") => {
      if (isLoading || !content.trim()) return;

      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: content.trim(),
      };

      const assistantId = uid();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
      };

      // For generate mode, don't add the user message to display
      if (mode === "discovery") {
        setMessages((prev) => [...prev, userMessage, assistantMessage]);
      } else {
        setMessages((prev) => [...prev, assistantMessage]);
      }

      setIsLoading(true);
      setError(null);

      // Build the messages array to send (exclude the empty assistant placeholder)
      const history = [...messages, userMessage].map(({ role, content }) => ({
        role,
        content,
      }));

      abortRef.current = new AbortController();

      try {
        const res = await fetch(api, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, mode }),
          signal: abortRef.current.signal,
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `HTTP ${res.status}`);
        }

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;

          // Update assistant message in real-time
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: accumulated } : m
            )
          );
        }

        const finalMessage: ChatMessage = {
          id: assistantId,
          role: "assistant",
          content: accumulated,
        };

        onFinish?.(finalMessage);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;

        const message =
          err instanceof Error ? err.message : "Something went wrong.";
        setError(message);
        onError?.(err instanceof Error ? err : new Error(message));

        // Remove the empty assistant placeholder on error
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [api, isLoading, messages, onFinish, onError]
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsLoading(false);
    setError(null);
  }, []);

  return { messages, isLoading, error, sendMessage, reset };
}
