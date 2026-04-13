"use client";

import { useRouter } from "next/navigation";
import { Zap, Flame, CircleEllipsis } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { usePostModal } from "@/context/PostModalContext";
import type { UserProfile } from "@/types";

interface Props {
  viewer: UserProfile | null;
}

const SHORTCUTS = [
  { type: "flex"  as const, label: "Flex",  icon: Zap,        color: "var(--flex-color)"  },
  { type: "roast" as const, label: "Roast", icon: Flame,      color: "var(--roast-color)" },
  { type: "ask"   as const, label: "Misc",  icon: CircleEllipsis, color: "var(--ask-color)" },
];

export function QuickPostBar({ viewer }: Props) {
  const router = useRouter();
  const { open } = usePostModal();

  function handleOpen(type?: "flex" | "roast" | "ask") {
    if (!viewer) {
      router.push("/auth/sign-in");
      return;
    }
    open({ initialType: type });
  }

  return (
    <div className="w-full max-w-xl mx-auto bg-[var(--bg-card)] border border-[var(--border)] rounded-[var(--radius-md)] p-4 shadow-[var(--shadow-sm)]">
      {/* Top row: avatar + button */}
      <div className="flex items-center gap-3">
        <Avatar
          name={viewer?.displayName ?? "Guest"}
          src={viewer?.avatarUrl}
          size="md"
          authorType="human"
          className="flex-shrink-0"
        />
        <button
          type="button"
          onClick={() => handleOpen()}
          className="flex-1 text-left px-4 py-2 rounded-[var(--radius-md)] border border-[var(--border)] text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-all tracking-tight"
        >
          Start a post
        </button>
      </div>

      {/* Divider */}
      <div className="border-t border-[var(--border)] mt-3 mb-2" />

      {/* Shortcut buttons */}
      <div className="flex items-center justify-around">
        {SHORTCUTS.map(({ type, label, icon: Icon, color }) => (
          <button
            key={type}
            type="button"
            onClick={() => handleOpen(type)}
            className="flex items-center gap-2 px-4 py-1.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-all tracking-tight"
          >
            <Icon size={16} style={{ color }} strokeWidth={2} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
