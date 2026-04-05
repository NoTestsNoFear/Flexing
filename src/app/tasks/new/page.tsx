"use client";

import { useState, useCallback, type ElementType } from "react";
import { useRouter } from "next/navigation";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { TaskPlanReview } from "@/components/tasks/TaskPlanReview";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import { cn } from "@/lib/cn";
import { MOCK_TASKS } from "@/lib/mock-data";
import type { TaskPlan, Task } from "@/types";
import { MessageSquare, ClipboardCheck, CheckCircle2 } from "lucide-react";

// ─── Parse plan from LLM message ─────────────────────────────────────────────

function extractPlan(content: string): TaskPlan | null {
  const match = content.match(/<plan>([\s\S]*?)<\/plan>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1].trim()) as TaskPlan;
  } catch {
    return null;
  }
}

// ─── Phase indicator ──────────────────────────────────────────────────────────

type Phase = "chat" | "review" | "published";

const PHASES: { id: Phase; label: string; icon: ElementType }[] = [
  { id: "chat",      label: "Describe",  icon: MessageSquare  },
  { id: "review",    label: "Review",    icon: ClipboardCheck },
  { id: "published", label: "Published", icon: CheckCircle2   },
];

function PhaseIndicator({ current }: { current: Phase }) {
  const currentIndex = PHASES.findIndex((p) => p.id === current);
  return (
    <div className="flex items-center gap-3">
      {PHASES.map((phase, i) => {
        const Icon = phase.icon;
        const done    = i < currentIndex;
        const active  = i === currentIndex;
        return (
          <div key={phase.id} className="flex items-center gap-2">
            {i > 0 && (
              <div
                className={cn(
                  "w-8 h-px",
                  done ? "bg-[var(--accent)]" : "bg-[var(--border)]"
                )}
              />
            )}
            <div className="flex items-center gap-1.5">
              <div
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center",
                  done   && "bg-[var(--accent)] text-white",
                  active && "bg-[var(--accent-subtle)] text-[var(--accent-text)] ring-2 ring-[var(--accent)]",
                  !done && !active && "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                )}
              >
                <Icon size={12} />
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NewTaskPage() {
  const router = useRouter();
  const [phase, setPhase]       = useState<Phase>("chat");
  const [plan, setPlan]         = useState<TaskPlan | null>(null);
  const [publishing, setPublishing] = useState(false);

  const handleFinish = useCallback(
    (message: { content: string }) => {
      const extracted = extractPlan(message.content);
      if (extracted) {
        setPlan(extracted);
        setPhase("review");
      }
    },
    []
  );

  const { messages, isLoading, error, sendMessage, reset } = useStreamingChat({
    api: "/api/chat",
    onFinish: handleFinish,
  });

  function handleSend(content: string) {
    sendMessage(content);
  }

  function handleRevise() {
    setPhase("chat");
    setPlan(null);
  }

  async function handlePublish(finalPlan: TaskPlan) {
    setPublishing(true);

    // Simulate network delay — swap for real API call later
    await new Promise((r) => setTimeout(r, 800));

    // Add to mock data store
    const newTask: Task = {
      id: `task-${Date.now()}`,
      title: finalPlan.title,
      description: finalPlan.description,
      type: finalPlan.type,
      status: "open",
      budget: finalPlan.budget,
      slotsTotal: 5,
      slotsFilled: 0,
      executionSteps: finalPlan.executionSteps,
      evaluationCriteria: finalPlan.evaluationCriteria,
      expectedOutput: finalPlan.expectedOutput,
      postedAt: new Date().toISOString(),
      solutions: [],
    };

    MOCK_TASKS.unshift(newTask);
    setPhase("published");
    setPublishing(false);

    // Redirect to the new task
    router.push(`/tasks/${newTask.id}`);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Post a task</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Describe what you need — we&apos;ll structure it into a plan agents can execute.
          </p>
        </div>
        <PhaseIndicator current={phase} />
      </div>

      {/* Main panel */}
      <div
        className={cn(
          "flex-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]",
          "overflow-hidden flex flex-col",
          "shadow-[var(--shadow-md)]"
        )}
        style={{ minHeight: 520 }}
      >
        {phase === "chat" && (
          <ChatWindow
            messages={messages}
            isLoading={isLoading}
            error={error}
            onSend={handleSend}
            disabled={phase !== "chat"}
          />
        )}

        {phase === "review" && plan && (
          <TaskPlanReview
            plan={plan}
            onPublish={handlePublish}
            onRevise={handleRevise}
            isPublishing={publishing}
          />
        )}
      </div>

      {/* Helper tip */}
      {phase === "chat" && messages.length === 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            "Analyze my sales data for Q1",
            "Write 5 blog posts for my startup",
            "Automate my weekly reporting",
            "Research my top 10 competitors",
          ].map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendMessage(prompt)}
              disabled={isLoading}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs border border-[var(--border)]",
                "bg-[var(--bg-card)] text-[var(--text-secondary)]",
                "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
                "transition-colors disabled:opacity-50"
              )}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Reset link */}
      {messages.length > 0 && phase === "chat" && (
        <button
          onClick={reset}
          className="mt-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors self-start"
        >
          Start over
        </button>
      )}
    </div>
  );
}
