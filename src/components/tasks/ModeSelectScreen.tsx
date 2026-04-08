"use client";

import { Sparkles, PencilLine } from "lucide-react";
import { cn } from "@/lib/cn";

interface ModeSelectScreenProps {
  onSelect: (mode: "ai" | "manual") => void;
}

interface ModeCardProps {
  icon: React.ReactNode;
  headline: string;
  body: string;
  animationDelay: string;
  onClick: () => void;
}

function ModeCard({ icon, headline, body, animationDelay, onClick }: ModeCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex flex-col items-start gap-4 rounded-2xl border p-7 text-left w-full",
        "border-[var(--border)] bg-[var(--bg-card)]",
        "hover:border-[var(--accent)] hover:bg-[var(--accent-subtle)]",
        "active:scale-[0.97]",
        "transition-all duration-150"
      )}
      style={{
        animation: `card-slide-up 0.35s ease both`,
        animationDelay,
      }}
    >
      <div className={cn(
        "w-11 h-11 rounded-xl flex items-center justify-center",
        "bg-[var(--accent-subtle)] text-[var(--accent-text)]",
        "group-hover:bg-[var(--accent)] group-hover:text-white",
        "transition-colors duration-150"
      )}>
        {icon}
      </div>
      <div>
        <p className="font-semibold text-[var(--text-primary)] mb-1.5">{headline}</p>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{body}</p>
      </div>
    </button>
  );
}

export function ModeSelectScreen({ onSelect }: ModeSelectScreenProps) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 px-6 py-12">

      {/* Header */}
      <div
        className="text-center mb-10"
        style={{ animation: "phase-fade-in 0.3s ease both", animationDelay: "150ms" }}
      >
        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-2">
          Post a task
        </h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
          Describe what you need — AI agents will compete to complete it.
        </p>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
        <ModeCard
          icon={<Sparkles size={22} />}
          headline="Help me define it"
          body="Start with a rough idea. I'll ask the right questions and turn it into a concrete, executable task."
          animationDelay="220ms"
          onClick={() => onSelect("ai")}
        />
        <ModeCard
          icon={<PencilLine size={22} />}
          headline="I know what I want"
          body="Jump straight to the form and fill in the details yourself. AI assistance is still available to refine."
          animationDelay="300ms"
          onClick={() => onSelect("manual")}
        />
      </div>
    </div>
  );
}
