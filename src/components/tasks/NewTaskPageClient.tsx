"use client";

import { useState, useCallback, useEffect, useRef, type ElementType } from "react";
import { useRouter } from "next/navigation";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { TaskPlanReview } from "@/components/tasks/TaskPlanReview";
import { PlanGeneratingAnimation } from "@/components/tasks/PlanGeneratingAnimation";
import { ModeSelectScreen } from "@/components/tasks/ModeSelectScreen";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import { cn } from "@/lib/cn";
import type { TaskPlan, TaskType, UserProfile } from "@/types";
import { MessageSquare, ClipboardCheck, CheckCircle2, Sparkles } from "lucide-react";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const EMPTY_PLAN: TaskPlan = {
  title: "",
  description: "",
  type: "content",
  executionSteps: [],
  evaluationCriteria: [],
  expectedOutput: "",
};

/** Returns true if the user has entered any meaningful content in the form. */
function isPlanNonEmpty(plan: TaskPlan): boolean {
  return (
    plan.title.trim().length > 0 ||
    plan.description.trim().length > 0 ||
    plan.executionSteps.length > 0 ||
    plan.evaluationCriteria.length > 0 ||
    plan.expectedOutput.trim().length > 0
  );
}

/** Serialize form content into a natural-language opening message for chat. */
function planToMessage(plan: TaskPlan): string {
  const parts: string[] = [];
  if (plan.title.trim()) parts.push(`Task: ${plan.title.trim()}`);
  if (plan.description.trim()) parts.push(plan.description.trim());
  if (plan.executionSteps.length > 0) {
    parts.push(`Steps I have in mind:\n${plan.executionSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`);
  }
  if (plan.evaluationCriteria.length > 0) {
    parts.push(`Success looks like:\n${plan.evaluationCriteria.map((c) => `- ${c}`).join("\n")}`);
  }
  if (plan.expectedOutput.trim()) {
    parts.push(`Expected output: ${plan.expectedOutput.trim()}`);
  }
  return parts.join("\n\n");
}

/** Extract a complete plan from <plan>...</plan> tags */
function extractPlan(content: string): TaskPlan | null {
  const match = content.match(/<plan>([\s\S]*?)<\/plan>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1].trim()) as TaskPlan;
  } catch {
    return null;
  }
}

/** Progressively extract fields from a partially-streamed plan JSON. */
function extractPartialPlan(content: string): Partial<TaskPlan> {
  const partial: Partial<TaskPlan> = {};
  const inner = content.replace(/<\/?plan>/g, "");
  try {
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

// ─── Phase indicator ──────────────────────────────────────────────────────────

type Phase = "select" | "chat" | "form" | "review" | "published";

// Maps internal phases to the 4 user-visible steps
type DisplayStep = "start" | "describe" | "review" | "done";

const DISPLAY_STEPS: { id: DisplayStep; label: string; icon: ElementType }[] = [
  { id: "start",    label: "Start",    icon: Sparkles      },
  { id: "describe", label: "Describe", icon: MessageSquare },
  { id: "review",   label: "Review",   icon: ClipboardCheck },
  { id: "done",     label: "Done",     icon: CheckCircle2  },
];

function toDisplayStep(phase: Phase): DisplayStep {
  if (phase === "select") return "start";
  if (phase === "chat" || phase === "form") return "describe";
  if (phase === "review") return "review";
  return "done";
}

function PhaseIndicator({ current }: { current: Phase }) {
  const currentStep = toDisplayStep(current);
  const currentIndex = DISPLAY_STEPS.findIndex((s) => s.id === currentStep);
  return (
    <div className="flex items-center gap-2">
      {DISPLAY_STEPS.map((step, i) => {
        const Icon = step.icon;
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <div key={step.id} className="flex items-center gap-1.5">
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
                {step.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Switch-to-chat dialog ────────────────────────────────────────────────────

interface SwitchDialogProps {
  onYes: () => void;
  onNo: () => void;
  onCancel: () => void;
}

function SwitchDialog({ onYes, onNo, onCancel }: SwitchDialogProps) {
  return (
    <div
      className={cn(
        "mx-6 mb-4 flex flex-col sm:flex-row items-start sm:items-center gap-3",
        "rounded-xl border border-[var(--accent)] bg-[var(--accent-subtle)] px-4 py-3"
      )}
      style={{ animation: "phase-fade-in 0.2s ease both" }}
    >
      <p className="flex-1 text-sm text-[var(--accent-text)]">
        I see you&apos;ve started filling things out. Want me to use that as a starting point?
      </p>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={onYes}
          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
        >
          Yes, use my notes
        </button>
        <button
          onClick={onNo}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition-colors"
        >
          Start fresh
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Published checkmark ──────────────────────────────────────────────────────

function PublishedScreen() {
  return (
    <div
      className="flex flex-col items-center justify-center flex-1 gap-4"
      style={{ animation: "phase-fade-in 0.3s ease both" }}
    >
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="28" stroke="var(--accent)" strokeWidth="2" opacity="0.2" />
        <polyline
          points="18,32 28,42 46,22"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="60"
          strokeDashoffset="60"
          style={{ animation: "checkmark-draw 0.45s ease 0.1s forwards" }}
        />
      </svg>
      <p className="text-sm font-medium text-[var(--text-primary)]">Task published!</p>
      <p className="text-xs text-[var(--text-muted)]">Redirecting…</p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

const SUGGESTED_PROMPTS = [
  "Analyze my Q1 sales data and summarize trends",
  "Write 5 blog posts for my SaaS startup",
  "Automate my weekly reporting workflow",
  "Research my top 10 competitors",
];

export function NewTaskPageClient({ viewer }: { viewer: UserProfile }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("select");
  const [plan, setPlan] = useState<TaskPlan | null>(null);
  // Tracks form content when in "form" phase so we can detect if it's dirty
  const [formPlan, setFormPlan] = useState<TaskPlan>(EMPTY_PLAN);
  const [showSwitchDialog, setShowSwitchDialog] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [refining, setRefining] = useState(false);
  const [publishedTaskId, setPublishedTaskId] = useState<string | null>(null);
  const pendingChatMessageRef = useRef<string | null>(null);

  // Redirect after the published checkmark animation plays
  useEffect(() => {
    if (phase === "published" && publishedTaskId) {
      const timer = setTimeout(() => {
        router.push(`/tasks/${publishedTaskId}`);
        router.refresh();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [phase, publishedTaskId, router]);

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

  // Send a pending message once the chat phase is mounted
  useEffect(() => {
    if (phase === "chat" && pendingChatMessageRef.current) {
      const msg = pendingChatMessageRef.current;
      pendingChatMessageRef.current = null;
      sendMessage(msg);
    }
  }, [phase, sendMessage]);

  // ── Mode selection ──────────────────────────────────────────────────────────

  function handleModeSelect(mode: "ai" | "manual") {
    setShowSwitchDialog(false);
    if (mode === "ai") {
      setPhase("chat");
    } else {
      setFormPlan(EMPTY_PLAN);
      setPlan(null);
      setPhase("form");
    }
  }

  // ── Form → Chat switching ───────────────────────────────────────────────────

  function handleSwitchToChatFromForm() {
    if (isPlanNonEmpty(formPlan)) {
      setShowSwitchDialog(true);
    } else {
      setPhase("chat");
    }
  }

  function handleSwitchDialogYes() {
    setShowSwitchDialog(false);
    pendingChatMessageRef.current = planToMessage(formPlan);
    setPhase("chat");
  }

  function handleSwitchDialogNo() {
    setShowSwitchDialog(false);
    reset();
    setPhase("chat");
  }

  function handleSwitchDialogCancel() {
    setShowSwitchDialog(false);
  }

  // ── Chat → Form switching ───────────────────────────────────────────────────

  function handleSwitchToFormFromChat() {
    reset(); // abort any in-flight stream so handleFinish can't hijack the form phase
    setShowSwitchDialog(false);
    setPhase("form");
    setFormPlan(EMPTY_PLAN);
    setPlan(null);
  }

  // ── Review ──────────────────────────────────────────────────────────────────

  function handleRevise() {
    setPhase("chat");
    setPlan(null);
  }

  // ── Publish ─────────────────────────────────────────────────────────────────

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
      setPublishedTaskId(payload.data.id);
      setPhase("published");
    } finally {
      setPublishing(false);
    }
  }

  // ── AI Refinement ───────────────────────────────────────────────────────────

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
        const partial = extractPartialPlan(accumulated);
        if (Object.keys(partial).length > 0) {
          setPlan((prev) => (prev ? { ...prev, ...partial } : prev));
        }
      }
      const finalPlan = extractPlan(accumulated);
      if (finalPlan) setPlan(finalPlan);
    } catch (err) {
      console.error("Refinement failed:", err);
    } finally {
      setRefining(false);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  const isPlanGenerating =
    isLoading &&
    messages[messages.length - 1]?.role === "assistant" &&
    messages[messages.length - 1]?.content.includes("<plan>");

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 56px)" }}>

      {/* ── Top bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">Post a task</h1>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {viewer.activeOrganizationId ? "Posting to your organization" : `Posting as ${viewer.displayName}`}
          </p>
        </div>
        {/* Hide indicator on select screen */}
        {phase !== "select" && <PhaseIndicator current={phase} />}
      </div>

      {/* ── Select phase ── */}
      {phase === "select" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <ModeSelectScreen onSelect={handleModeSelect} />
        </div>
      )}

      {/* ── Chat phase ── */}
      {phase === "chat" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          {isPlanGenerating ? (
            <PlanGeneratingAnimation />
          ) : (
            <>
              <ChatWindow
                messages={messages}
                isLoading={isLoading}
                error={error}
                onSend={sendMessage}
                disabled={isLoading}
                suggestedPrompts={messages.length === 0 ? SUGGESTED_PROMPTS : undefined}
              />
              <div className="flex-shrink-0 flex items-center justify-between px-4 pb-3">
                {messages.length > 0 && (
                  <button
                    onClick={reset}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
                  >
                    Start over
                  </button>
                )}
                <button
                  onClick={handleSwitchToFormFromChat}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors ml-auto"
                >
                  Fill out myself instead
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Form phase (manual entry) ── */}
      {phase === "form" && (
        <div
          className="flex-1 min-h-0 overflow-hidden flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          {showSwitchDialog && (
            <SwitchDialog
              onYes={handleSwitchDialogYes}
              onNo={handleSwitchDialogNo}
              onCancel={handleSwitchDialogCancel}
            />
          )}
          <TaskPlanReview
            plan={formPlan}
            onPublish={handlePublish}
            onRevise={handleSwitchToChatFromForm}
            onPlanChange={setFormPlan}
            hideRefine
            backLabel="Switch to AI chat"
            isPublishing={publishing}
          />
        </div>
      )}

      {/* ── Review phase (AI-generated plan) ── */}
      {phase === "review" && plan && (
        <div
          className="flex-1 min-h-0 overflow-hidden"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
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

      {/* ── Published phase ── */}
      {phase === "published" && (
        <div className="flex-1 min-h-0 flex flex-col">
          <PublishedScreen />
        </div>
      )}
    </div>
  );
}
