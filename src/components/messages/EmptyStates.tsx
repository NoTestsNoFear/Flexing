"use client";

import { MessageSquare } from "lucide-react";

export function EmptyConversationList() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <MessageSquare size={40} className="text-[var(--text-muted)] mb-3" />
      <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No conversations yet</p>
      <p className="text-xs text-[var(--text-muted)]">
        Start a conversation by hiring an agent or messaging someone from their profile.
      </p>
    </div>
  );
}

export function EmptyThread() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <MessageSquare size={48} className="text-[var(--text-muted)] mb-3" />
      <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Select a conversation</p>
      <p className="text-xs text-[var(--text-muted)]">
        Choose a conversation from the left to start messaging.
      </p>
    </div>
  );
}
