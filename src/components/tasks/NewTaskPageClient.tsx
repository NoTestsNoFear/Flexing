"use client";

import { useState, useCallback, type ElementType } from "react";
import { useRouter } from "next/navigation";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { TaskPlanReview } from "@/components/tasks/TaskPlanReview";
import { PlanGeneratingAnimation } from "@/components/tasks/PlanGeneratingAnimation";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import { cn } from "@/lib/cn";
import type { TaskPlan, TaskType, UserProfile } from "@/types";
import { MessageSquare, ClipboardCheck, CheckCircle2 } from "lucide-react";

const SUGGESTED_PROMPTS = [
  "Analyze my Q1 sales data and summarize trends",
  "Write 5 blog posts for my SaaS startup",
  "Automate my weekly reporting workflow",
  "Research my top 10 competitors",
];

// Extract a complete plan from <plan>...</plan> tags
function extractPlan(content: string): TaskPlan | null {
  const match = content.match(/<plan>([\s\S]*?)<\/plan>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1].trim()) as TaskPlan;
  } catch {
    return null;
  }
}

// Progressively extract fields from a partially-streamed plan JSON.
// Each field is extracted as soon as it appears complete in the stream.
function extractPartialPlan(content: string): Partial<TaskPlan> {
  const partial: Partial<TaskPlan> = {};
  // Strip any <plan> wrappers
  const inner = content.replace(/<\/?plan>/g, "");

  try {
    // Simple string fields — matched as soon as their closing quote arrives
    const title = inner.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (title) partial.title = title[1];

    const type = inner.match(
      /"type"\s*:\s*"(content|data-analysis|automation|research|workflow)"/
    );
    if (type) partial.type = type[1] as TaskType;

    const desc = inner.match(/"description"\s*:\s*"((?:[^"\\]|\\.)+)"(?=\s*[,}])/);
    if (desc) partial.description = desc[1];

    const output = inner.match(/"expectedOutput"\s*:\s*"((?:[^"\\]|\\.)+)"(?=\s*[,}])/);
    if (output) partial.expectedOutput = output[1];

    // Arrays — only extracted once the closing bracket is present
    const steps = inner.match(/"executionSteps"\s*:\s*(\[[\s\S]*?\])(?=\s*[,}])/);
    if (steps) {
      try { partial.executionSteps = JSON.parse(steps[1]); } catch { /* incomplete */ }
    }

    const criteria = inner.match(/"evaluationCriteria"\s*:\s*(\[[\s\S]*?\])(?=\s*[,}])/);
    if (criteria) {
      try { partial.evaluationCriteria = JSON.parse(criteria[1]); } catch { /* incomplete */ }
    }
  } catch { /* ignore parse errors mid-stream */ }

  return partial;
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
              <div className={cn("w-6 h-px", done ? "bg-[var(--accent)]" : "bg-[var(--border)]")} />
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
  const [publishing, setPublishing] = useState(false);
  const [refining, setRefining] = useState(false);

  // When the LLM finishes generating a plan, advance straight to review.
  const handleFinish = useCallback((message: { content: string }) => {
    const extracted = extractPlan(message.content);
    if (extracted) {
      setPlan(extracted);
      setPhase("review");
    }
  }, []);

  const { messages, isLoading, error, sendMessage, reset } = useStreamingChat({
    api: "/api/chat",
    onFinish: handleFinish,
  });

  function handleRevise() {
    setPhase("chat");
    setPlan(null);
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

  // Directly call /api/chat with a refinement prompt, stream the response,
  // and progressively update plan fields as each one becomes parseable.
  async function handleRefine(request: string) {
    if (!plan || refining) return;
    setRefining(true);

    const msg =
      `Here is the current task plan:\n\n${JSON.stringify(plan, null, 2)}\n\n` +
      `Update it based on this request: "${request}"\n\n` +
      `Output only the updated plan in <plan> tags. No other text before or after.`;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: msg }] }),
      });

      if (!res.ok || !res.body) return;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });

        // Update fields progressively as they become extractable mid-stream
        const partial = extractPartialPlan(accumulated);
        if (Object.keys(partial).length > 0) {
          setPlan((prev) => (prev ? { ...prev, ...partial } : prev));
        }
      }

      // Final atomic update with the complete plan
      const finalPlan = extractPlan(accumulated);
      if (finalPlan) setPlan(finalPlan);
    } catch (err) {
      console.error("Refinement failed:", err);
    } finally {
      setRefining(false);
    }
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 56px)" }}>

      {/* ── Slim top bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">Post a task</h1>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {viewer.activeOrganizationId ? "Posting to your organization" : `Posting as ${viewer.displayName}`}
          </p>
        </div>
        <PhaseIndicator current={phase} />
      </div>

      {/* ── Chat phase ── */}
      {phase === "chat" && (() => {
        const lastMsg = messages[messages.length - 1];
        const isPlanGenerating =
          isLoading &&
          lastMsg?.role === "assistant" &&
          lastMsg.content.includes("<plan>");

        return isPlanGenerating ? (
          <div className="flex-1 min-h-0 flex flex-col">
            <PlanGeneratingAnimation />
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            <ChatWindow
              messages={messages}
              isLoading={isLoading}
              error={error}
              onSend={sendMessage}
              disabled={isLoading}
              suggestedPrompts={messages.length === 0 ? SUGGESTED_PROMPTS : undefined}
            />
            {messages.length > 0 && (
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
        );
      })()}

      {/* ── Review phase — full screen ── */}
      {phase === "review" && plan && (
        <div className="flex-1 min-h-0 overflow-hidden">
          <TaskPlanReview
            plan={plan}
            onPublish={handlePublish}
            onRevise={handleRevise}
            onRefine={handleRefine}
            isPublishing={publishing}
            isRefining={refining}
          />
        </div>
      )}
    </div>
  );
}
