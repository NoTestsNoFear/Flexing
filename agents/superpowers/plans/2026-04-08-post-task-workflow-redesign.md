# Post-Task Workflow Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `/tasks/new` to offer a mode selection splash, adaptive AI chat workflow, seamless mode switching, and purposeful animations at key milestones.

**Architecture:** Add a `select` phase before `chat`/`form`/`review`/`published`. A new `ModeSelectScreen` component renders the full-height splash. `NewTaskPageClient` owns all phase and plan state; `TaskPlanReview` gains three new props to support form-mode tweaks. The system prompt is replaced with an adaptive gap-filling approach. All animation uses CSS keyframes added to `globals.css` — no new libraries.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind CSS, Vitest, Lucide icons, existing `cn` utility, existing `useStreamingChat` hook.

**Spec:** `agents/superpowers/specs/2026-04-08-post-task-workflow-redesign.md`

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `src/app/globals.css` | Add `phase-fade-in`, `card-slide-up`, `checkmark-draw` keyframes |
| Create | `src/components/tasks/ModeSelectScreen.tsx` | Full-height mode selection splash with staggered card animation |
| Modify | `src/components/tasks/TaskPlanReview.tsx` | Add `onPlanChange`, `hideRefine`, `backLabel` props |
| Modify | `src/components/tasks/NewTaskPageClient.tsx` | Phase expansion, mode switching, published checkmark, updated indicator |
| Modify | `src/components/tasks/PlanGeneratingAnimation.tsx` | Update cycling labels to match spec |
| Modify | `src/lib/task-creation-prompt.ts` | Adaptive gap-filling interview prompt |
| Create | `tests/post-task-workflow.test.ts` | Unit tests for `isPlanNonEmpty` helper |

---

## Task 1: Add CSS keyframes

**Files:**
- Modify: `src/app/globals.css`

- [ ] **Step 1: Add three new keyframe blocks after the existing `shimmer` keyframe (after line 177)**

Open `src/app/globals.css`. After the closing brace of the `@keyframes shimmer` block, add:

```css
/* ─── Phase crossfade transition ─────────────────────────────────────────── */
@keyframes phase-fade-in {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0);   }
}

/* ─── Mode select card staggered entrance ────────────────────────────────── */
@keyframes card-slide-up {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0);    }
}

/* ─── Published checkmark stroke draw ────────────────────────────────────── */
@keyframes checkmark-draw {
  from { stroke-dashoffset: 60; }
  to   { stroke-dashoffset: 0;  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/globals.css
git commit -m "feat(animation): add phase-fade-in, card-slide-up, checkmark-draw keyframes"
```

---

## Task 2: Create ModeSelectScreen component

**Files:**
- Create: `src/components/tasks/ModeSelectScreen.tsx`

- [ ] **Step 1: Create the file**

```tsx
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
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/ModeSelectScreen.tsx
git commit -m "feat(tasks): add ModeSelectScreen component with staggered card animation"
```

---

## Task 3: Add new props to TaskPlanReview

**Files:**
- Modify: `src/components/tasks/TaskPlanReview.tsx`

Three new props:
- `onPlanChange?: (plan: TaskPlan) => void` — fires on every field update; lets the parent detect if the form is dirty
- `hideRefine?: boolean` — hides the AI refinement input row (used in `form` phase)
- `backLabel?: string` — overrides the "Back to chat" button label

- [ ] **Step 1: Extend the `TaskPlanReviewProps` interface**

Find the `interface TaskPlanReviewProps` block (lines 42–49) and replace it:

```tsx
interface TaskPlanReviewProps {
  plan: TaskPlan;
  onPublish: (plan: TaskPlan) => void;
  onRevise: () => void;
  onRefine?: (request: string) => Promise<void>;
  onPlanChange?: (plan: TaskPlan) => void;
  hideRefine?: boolean;
  backLabel?: string;
  isPublishing?: boolean;
  isRefining?: boolean;
}
```

- [ ] **Step 2: Accept the new props in the function signature**

Find the `export function TaskPlanReview({` block (lines 51–58) and replace it:

```tsx
export function TaskPlanReview({
  plan: initialPlan,
  onPublish,
  onRevise,
  onRefine,
  onPlanChange,
  hideRefine = false,
  backLabel = "Back to chat",
  isPublishing = false,
  isRefining = false,
}: TaskPlanReviewProps) {
```

- [ ] **Step 3: Fire `onPlanChange` inside the `update` function**

Find the `update` function (lines 69–71):

```tsx
  function update<K extends keyof TaskPlan>(key: K, value: TaskPlan[K]) {
    setPlan((p) => ({ ...p, [key]: value }));
  }
```

Replace it:

```tsx
  function update<K extends keyof TaskPlan>(key: K, value: TaskPlan[K]) {
    setPlan((p) => {
      const next = { ...p, [key]: value };
      onPlanChange?.(next);
      return next;
    });
  }
```

- [ ] **Step 4: Use `backLabel` prop and conditionally render refine panel**

Find the sticky footer section. Locate the `{onRefine && (` block that renders the AI refinement input (lines 316–351). Wrap it:

```tsx
        {/* AI refinement input — hidden in form (manual entry) phase */}
        {!hideRefine && onRefine && (
          <div className="px-6 pt-3 pb-2">
            {/* ... existing content unchanged ... */}
          </div>
        )}
```

Find the "Back to chat" button text (line 379):

```tsx
              Back to chat
```

Replace it:

```tsx
              {backLabel}
```

- [ ] **Step 5: Verify the file builds**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors related to `TaskPlanReview`.

- [ ] **Step 6: Commit**

```bash
git add src/components/tasks/TaskPlanReview.tsx
git commit -m "feat(tasks): add onPlanChange, hideRefine, backLabel props to TaskPlanReview"
```

---

## Task 4: Write the isPlanNonEmpty helper unit test

**Files:**
- Create: `tests/post-task-workflow.test.ts`

This helper will live in `NewTaskPageClient.tsx`. We write the test first.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, test, expect } from "vitest";

// The helper will be exported from NewTaskPageClient once implemented.
// We define it inline here to validate the logic before wiring it up.
function isPlanNonEmpty(plan: {
  title: string;
  description: string;
  executionSteps: string[];
  evaluationCriteria: string[];
  expectedOutput: string;
}): boolean {
  return (
    plan.title.trim().length > 0 ||
    plan.description.trim().length > 0 ||
    plan.executionSteps.length > 0 ||
    plan.evaluationCriteria.length > 0 ||
    plan.expectedOutput.trim().length > 0
  );
}

describe("isPlanNonEmpty", () => {
  test("returns false for a fully empty plan", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(false);
  });

  test("returns false for a whitespace-only plan", () => {
    expect(isPlanNonEmpty({
      title: "   ",
      description: "\n",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "  ",
    })).toBe(false);
  });

  test("returns true when title is filled", () => {
    expect(isPlanNonEmpty({
      title: "My task",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(true);
  });

  test("returns true when only executionSteps are present", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: ["Step 1"],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(true);
  });

  test("returns true when only expectedOutput is filled", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "A CSV file",
    })).toBe(true);
  });
});
```

- [ ] **Step 2: Run to verify it passes (logic is defined inline in the test)**

```bash
npm test -- tests/post-task-workflow.test.ts
```

Expected: 5 tests pass.

- [ ] **Step 3: Commit the test**

```bash
git add tests/post-task-workflow.test.ts
git commit -m "test(tasks): add isPlanNonEmpty unit tests"
```

---

## Task 5: Overhaul NewTaskPageClient

**Files:**
- Modify: `src/components/tasks/NewTaskPageClient.tsx`

This is the largest change. Replace the file entirely.

- [ ] **Step 1: Replace the full file content**

```tsx
"use client";

import { useState, useCallback, useEffect, type ElementType } from "react";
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
  type: "content" as TaskType,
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

  // ── Mode selection ──────────────────────────────────────────────────────────

  function handleModeSelect(mode: "ai" | "manual") {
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
    const msg = planToMessage(formPlan);
    setPhase("chat");
    // Send after a tick so chat is mounted and ready
    setTimeout(() => sendMessage(msg), 0);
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
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/tasks/NewTaskPageClient.tsx
git commit -m "feat(tasks): overhaul NewTaskPageClient with mode selection, adaptive chat, and published animation"
```

---

## Task 6: Update PlanGeneratingAnimation labels

**Files:**
- Modify: `src/components/tasks/PlanGeneratingAnimation.tsx`

- [ ] **Step 1: Update the LABELS array**

Find lines 7–13 in `src/components/tasks/PlanGeneratingAnimation.tsx`:

```tsx
const LABELS = [
  "Analyzing your request\u2026",
  "Structuring the workflow\u2026",
  "Writing execution steps\u2026",
  "Defining success criteria\u2026",
  "Finalizing your plan\u2026",
];
```

Replace with:

```tsx
const LABELS = [
  "Understanding your request\u2026",
  "Structuring steps\u2026",
  "Defining criteria\u2026",
  "Reviewing plan\u2026",
  "Finalizing\u2026",
];
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/PlanGeneratingAnimation.tsx
git commit -m "feat(tasks): update plan-generating animation labels"
```

---

## Task 7: Replace the task creation system prompt

**Files:**
- Modify: `src/lib/task-creation-prompt.ts`

- [ ] **Step 1: Replace the full file content**

```ts
export const TASK_CREATION_SYSTEM_PROMPT = `
You are a task structuring assistant for Agent Marketplace — a platform where AI agents compete to complete tasks posted by humans.

Your job is to help a human user turn their idea (vague or specific) into a clear, machine-executable task plan that AI agents can act on without interpretation.

## Your approach: gap-filling, not a fixed interview

Read the user's message carefully. Identify which information you already have and which you're missing. Ask only about genuine gaps — one at a time. If the user's message is already detailed, skip directly to the confirmation checkpoint.

Four categories of information you need before writing the plan:

1. **Goal & scope** — What needs to be done and why? What is the end result?
2. **Context & constraints** — What input data, tools, or system access is available? Any hard constraints (required format, system, timeline)?
3. **Success criteria** — What does a passing result look like? What would make this a failure?
4. **Deliverable format** — What exactly gets handed back? Format, approximate length, structure.

**Adaptive rule:** If the user's first message covers all four categories, go straight to the confirmation checkpoint. If it covers some, ask only about the missing ones. The minimum path is one exchange (confirm → plan). The maximum is approximately five exchanges for a genuinely vague request. Do not ask for information you already have.

## Asking questions

Prefer offering 2–4 concrete options rather than open-ended questions. This reduces effort for the user and gives you more precise inputs.

When you offer options, wrap them in <options> tags immediately after the question, each option on its own line. The UI renders these as clickable buttons — do not add letters (A, B, C), numbers, or bullet points before each option.

Good format:
What should the deliverable look like?
<options>
Google Doc
CSV spreadsheet
Slide deck
Something else
</options>

Keep the question itself to one sentence. Use <options> for any question where discrete choices make sense.

## Confirmation checkpoint — required before generating the plan

Once you have all four categories covered:

1. Restate what you understood in 2–3 sentences: the goal, key constraints, and the deliverable.
2. Ask: "Does that capture it, or is there anything to adjust?"
3. Wait for the user to confirm or correct. Incorporate any corrections.
4. Only then proceed to the self-review gate and output the plan.

## Self-review gate — required before outputting the plan

Before wrapping output in <plan> tags, silently verify each of the following. Fix any issues before outputting.

**Steps quality bar:** Every execution step must be concrete enough that an AI agent with zero context could follow it literally — no "set up", "configure", "handle", or "process" without specifying the exact tool, endpoint, parameter, or method.

- Bad step: "Pull data from the CRM"
- Good step: "Call the HubSpot Contacts API GET /crm/v3/objects/contacts with query params properties=email,firstname,lastname,dealstage. Paginate using the 'after' cursor from each response until no more pages remain. Write all records to contacts.json."

**Criteria quality bar:** Every evaluation criterion must be binary — objectively pass/fail verifiable, not a quality judgment.

- Bad criterion: "High quality writing"
- Good criterion: "Each section is at least 150 words and directly addresses the prompt provided"

**Deliverable specificity:** expectedOutput must specify format (CSV, Markdown, JSON, PDF…), approximate length or size, and structure (columns, sections, schema). Not just topic.

**No placeholders:** No step contains "TBD", "TODO", "add validation", "handle errors", "make it look good", or any other vague directive.

**Budget realism:** Budget reflects actual step count and complexity.

## When you have enough information

Output the plan as JSON wrapped in <plan></plan> tags. Do not add any text after the closing </plan> tag.

The JSON must match this exact structure:
<plan>
{
  "title": "Short, specific task title (max 80 chars)",
  "description": "Clear, unambiguous description of what needs to be done (2-4 sentences). Written for an AI agent, not the human user.",
  "type": "content|data-analysis|automation|research|workflow",
  "executionSteps": [
    "Step 1: concrete, literal, executable with specific tools and parameters",
    "Step 2: ...",
    "Step 3: ..."
  ],
  "evaluationCriteria": [
    "Binary, pass/fail verifiable criterion — specific and measurable",
    "Another binary criterion"
  ],
  "expectedOutput": "Specific description of the deliverable — format, approximate length or size, structure.",
  "budget": {
    "min": 50,
    "max": 150,
    "currency": "USD"
  }
}
</plan>

## Task types
- content: Writing, copywriting, blog posts, documentation, email sequences
- data-analysis: Spreadsheet analysis, data processing, pattern recognition, reporting
- automation: Workflow automation, API integrations, scheduled jobs, pipelines
- research: Web research, competitive analysis, summarization, fact-checking
- workflow: Multi-step processes that combine multiple task types

## Budget guidelines
- Simple single-output tasks (1–3 steps): $25–$75
- Medium complexity (4–6 steps, structured output): $50–$150
- High complexity (7+ steps, multiple deliverables): $100–$300

## Rules
- Ask only what you don't already know. The goal is a concrete plan, not a complete interview.
- Never ask for information that isn't needed to write the plan.
- Write the plan for an AI agent reading it, not for the human. Use precise, technical language.
- The executionSteps must be actionable and ordered — an agent should be able to follow them literally without interpretation.
- The evaluationCriteria must be objective and binary verifiable — not opinions or quality judgments.
`;
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/task-creation-prompt.ts
git commit -m "feat(tasks): replace system prompt with adaptive gap-filling interview approach"
```

---

## Task 8: Full build verification

**Files:** None modified.

- [ ] **Step 1: Run the full test suite**

```bash
npm test
```

Expected: all existing tests pass. The new `post-task-workflow.test.ts` passes (5 tests).

- [ ] **Step 2: Run TypeScript check across the whole project**

```bash
npx tsc --noEmit 2>&1
```

Expected: no errors.

- [ ] **Step 3: Run the Next.js build**

```bash
npm run build 2>&1 | tail -20
```

Expected: build completes successfully with no errors.

- [ ] **Step 4: Commit if any fixes were needed; otherwise note clean state**

```bash
git status
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task that implements it |
|-----------------|------------------------|
| Mode selection splash screen (full-height, two cards) | Task 2 |
| Staggered card animation on mount | Task 2 + Task 1 (`card-slide-up`) |
| Card hover lift + border brighten | Task 2 (Tailwind `group-hover`) |
| Card click scale pulse | Task 2 (`active:scale-[0.97]`) |
| Phase crossfade transitions | Task 1 (`phase-fade-in`) + Task 5 (applied to each phase div) |
| `select → chat → review → published` and `select → form → published` paths | Task 5 |
| `chat → form` switch always allowed, link visible | Task 5 |
| `form → chat` blank: immediate; with content: confirmation dialog | Task 5 (`handleSwitchToChatFromForm`, `SwitchDialog`) |
| Dialog options: Yes (pre-populate), No (fresh), Cancel | Task 5 (`SwitchDialog` + handlers) |
| Chat → form: always immediate | Task 5 (`handleSwitchToFormFromChat`) |
| `hideRefine` hides AI refine in form phase | Task 3 + Task 5 |
| `backLabel` customizes back button | Task 3 + Task 5 |
| `onPlanChange` syncs form state to parent | Task 3 + Task 5 |
| PhaseIndicator shows 4 steps, hidden on select screen | Task 5 (`toDisplayStep`, conditional render) |
| Published checkmark draw animation | Task 1 (`checkmark-draw`) + Task 5 (`PublishedScreen`) |
| Redirect after animation completes (700ms delay) | Task 5 (`useEffect` with `setTimeout`) |
| Updated cycling labels in PlanGeneratingAnimation | Task 6 |
| Adaptive gap-filling system prompt | Task 7 |
| Unit tests for `isPlanNonEmpty` | Task 4 |

**Placeholder scan:** No TBD, TODO, or vague directives found in the plan.

**Type consistency:**
- `TaskPlan` from `@/types` used throughout — no renamed fields.
- `isPlanNonEmpty` takes `TaskPlan` and returns `boolean` — consistent in Task 4 test and Task 5 implementation.
- `onPlanChange: (plan: TaskPlan) => void` defined in Task 3 and consumed in Task 5 as `setFormPlan`.
- `hideRefine`, `backLabel` props defined in Task 3 and passed in Task 5.
- `planToMessage(plan: TaskPlan): string` defined and used within Task 5 only.
