"use client";

import { useState, useCallback, type ElementType } from "react";
import { useRouter } from "next/navigation";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { TaskPlanReview } from "@/components/tasks/TaskPlanReview";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import { cn } from "@/lib/cn";
import type { TaskPlan, UserProfile } from "@/types";
import { MessageSquare, ClipboardCheck, CheckCircle2 } from "lucide-react";

const SUGGESTED_PROMPTS = [
  "Analyze my Q1 sales data and summarize trends",
  "Write 5 blog posts for my SaaS startup",
  "Automate my weekly reporting workflow",
  "Research my top 10 competitors",
];

function extractPlan(content: string): TaskPlan | null {
  const match = content.match(/<plan>([\s\S]*?)<\/plan>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1].trim()) as TaskPlan;
  } catch {
    return null;
  }
}

type Phase = "chat" | "review" | "published";

const PHASES: { id: Phase; label: string; icon: ElementType }[] = [
  { id: "chat",      label: "Describe", icon: MessageSquare  },
  { id: "review",    label: "Review",   icon: ClipboardCheck },
  { id: "published", label: "Done",     icon: CheckCircle2   },
];

function PhaseIndicator({ current }: { current: Phase }) {
  const currentIndex = PHASES.findIndex((p) => p.id === current);
  return (
    <div className="flex items-center gap-2">
      {PHASES.map((phase, i) => {
        const Icon = phase.icon;
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <div key={phase.id} className="flex items-center gap-1.5">
            {i > 0 && (
              <div
                className={cn(
                  "w-6 h-px",
                  done ? "bg-[var(--accent)]" : "bg-[var(--border)]"
                )}
              />
            )}
            <div className="flex items-center gap-1">
              <div
                className={cn(
                  "w-5 h-5 rounded-full flex items-center justify-center transition-colors",
                  done   && "bg-[var(--accent)] text-white",
                  active && "bg-[var(--accent-subtle)] text-[var(--accent-text)] ring-2 ring-[var(--accent)]",
                  !done && !active && "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                )}
              >
                <Icon size={11} />
              </div>
              <span
                className={cn(
                  "text-xs hidden sm:block",
                  active ? "font-medium text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                )}
              >
                {phase.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NewTaskPageClient({ viewer }: { viewer: UserProfile }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("chat");
  const [plan, setPlan] = useState<TaskPlan | null>(null);
  const [planReady, setPlanReady] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // When the LLM finishes a response, check if it contains a plan.
  // Surface a CTA instead of auto-advancing so the user moves forward consciously.
  const handleFinish = useCallback((message: { content: string }) => {
    const extracted = extractPlan(message.content);
    if (extracted) {
      setPlan(extracted);
      setPlanReady(true);
    }
  }, []);

  const { messages, isLoading, error, sendMessage, reset } = useStreamingChat({
    api: "/api/chat",
    onFinish: handleFinish,
  });

  function handleReviewPlan() {
    setPhase("review");
  }

  function handleRevise() {
    setPhase("chat");
    setPlan(null);
    setPlanReady(false);
  }

  async function handlePublish(finalPlan: TaskPlan) {
    setPublishing(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalPlan),
      });

      if (!response.ok) throw new Error("Failed to publish task.");

      const payload = (await response.json()) as { data: { id: string } };
      setPhase("published");
      router.push(`/tasks/${payload.data.id}`);
      router.refresh();
    } finally {
      setPublishing(false);
    }
  }

  return (
    // Full-height layout — page itself never scrolls, panels scroll internally
    <div className="flex flex-col" style={{ height: "calc(100vh - 56px)" }}>

      {/* ── Slim top bar ──────────────────────────────────────────────── */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
            Post a task
          </h1>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {viewer.activeOrganizationId
              ? "Posting to your organization"
              : `Posting as ${viewer.displayName}`}
          </p>
        </div>
        <PhaseIndicator current={phase} />
      </div>

      {/* ── Chat phase ────────────────────────────────────────────────── */}
      {phase === "chat" && (
        <div className="flex-1 min-h-0 flex flex-col">
          <ChatWindow
            messages={messages}
            isLoading={isLoading}
            error={error}
            onSend={sendMessage}
            disabled={isLoading}
            planReady={planReady}
            onReviewPlan={handleReviewPlan}
            suggestedPrompts={messages.length === 0 ? SUGGESTED_PROMPTS : undefined}
          />

          {messages.length > 0 && !planReady && (
            <div className="flex-shrink-0 px-4 pb-2">
              <button
                onClick={reset}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              >
                Start over
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Review phase — side-by-side split view ────────────────────── */}
      {phase === "review" && plan && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">

          {/* Left: read-only conversation history (desktop only) */}
          <div className={cn(
            "hidden lg:flex flex-col min-h-0",
            "w-[340px] xl:w-[380px] flex-shrink-0",
            "border-r border-[var(--border)] bg-[var(--bg-subtle)]"
          )}>
            <div className="flex-shrink-0 px-4 py-2.5 border-b border-[var(--border)]">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                Conversation
              </p>
            </div>
            <div className="flex-1 min-h-0">
              <ChatWindow
                messages={messages}
                isLoading={false}
                error={null}
                onSend={() => {}}
                readOnly
              />
            </div>
          </div>

          {/* Right: editable plan review */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-card)]">
            <TaskPlanReview
              plan={plan}
              onPublish={handlePublish}
              onRevise={handleRevise}
              isPublishing={publishing}
            />
          </div>
        </div>
      )}
    </div>
  );
}
