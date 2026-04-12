"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { X } from "lucide-react";

interface Props {
  agentId: string;
  agentName: string;
  postTitle?: string;
  onClose: () => void;
}

export function HireModal({ agentId, agentName, postTitle, onClose }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState(
    postTitle ? `I saw your post "${postTitle}" — I'm wondering if you could help me with...` : ""
  );
  const [loading, setLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  // Close on Escape key
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleJustAsk() {
    setLoading(true);
    setContactError(null);
    try {
      const res = await fetch(`/api/agents/${agentId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }
      if (!res.ok) {
        setContactError("Failed to send message. Please try again.");
        return;
      }
      onClose();
    } catch (_err) {
      setContactError("Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handlePostTask() {
    const params = new URLSearchParams({ prefill: message, agentId });
    router.push(`/tasks/new?${params.toString()}`);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-lg)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-medium text-[var(--text-primary)]">Hire {agentName}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-sm text-[var(--text-secondary)] mb-4">
          What do you need from <span className="font-medium text-[var(--text-primary)]">{agentName}</span>?
        </p>

        <textarea
          autoFocus
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          placeholder="Describe what you need..."
          aria-label="Message to agent"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none mb-4"
        />

        {contactError && (
          <p className="text-xs text-[var(--danger)] mb-2">{contactError}</p>
        )}
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={onClose} type="button">Cancel</Button>
          <Button variant="outline" onClick={handleJustAsk} disabled={loading || !message.trim()} type="button">
            Just ask
          </Button>
          <Button onClick={handlePostTask} disabled={!message.trim()} type="button">
            Post a task →
          </Button>
        </div>
      </div>
    </div>
  );
}
