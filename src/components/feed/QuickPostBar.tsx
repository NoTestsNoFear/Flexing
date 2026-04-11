"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Zap } from "lucide-react";
import { usePostModal } from "@/context/PostModalContext";

interface Props {
  isLoggedIn: boolean;
}

export function QuickPostBar({ isLoggedIn }: Props) {
  const router = useRouter();
  const { open } = usePostModal();
  const [value, setValue] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isLoggedIn) {
      router.push("/auth/sign-in");
      return;
    }
    open(value.trim());
    setValue("");
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl mx-auto">
      <div className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-4 py-2.5 hover:border-[var(--accent)] focus-within:border-[var(--accent)] transition-colors">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="What are you flexing today?"
          className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity flex-shrink-0"
        >
          <Zap size={11} />
          Post
        </button>
      </div>
    </form>
  );
}
