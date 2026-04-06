"use client";

import { useState, useRef } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import type { TaskPlan, TaskType } from "@/types";
import { Pencil, Plus, X, Check, Sparkles, SendHorizonal } from "lucide-react";

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content",       label: "Content"       },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation",    label: "Automation"    },
  { value: "research",      label: "Research"      },
  { value: "workflow",      label: "Workflow"      },
];

// Inputs look like plain text until hovered/focused — Notion-style ghost editing
const ghostInput =
  "w-full bg-transparent rounded-lg outline-none transition-colors " +
  "hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-muted)] " +
  "focus:ring-1 focus:ring-[var(--accent)] " +
  "placeholder:text-[var(--text-muted)]";

interface TaskPlanReviewProps {
  plan: TaskPlan;
  onPublish: (plan: TaskPlan) => void;
  onRevise: () => void;
  onRefine?: (request: string) => Promise<void>;
  isPublishing?: boolean;
  isRefining?: boolean;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)] mb-2 px-2">
      {children}
    </p>
  );
}

export function TaskPlanReview({
  plan: initialPlan,
  onPublish,
  onRevise,
  onRefine,
  isPublishing = false,
  isRefining = false,
}: TaskPlanReviewProps) {
  // Sync external plan updates (streaming refinement) into local state
  const [plan, setPlan] = useState<TaskPlan>(initialPlan);
  const prevInitial = useRef(initialPlan);
  if (initialPlan !== prevInitial.current) {
    prevInitial.current = initialPlan;
    setPlan(initialPlan);
  }
  const [refineInput, setRefineInput] = useState("");
  const refineRef = useRef<HTMLInputElement>(null);

  function update<K extends keyof TaskPlan>(key: K, value: TaskPlan[K]) {
    setPlan((p) => ({ ...p, [key]: value }));
  }

  function updateStep(i: number, val: string) {
    const next = [...plan.executionSteps];
    next[i] = val;
    update("executionSteps", next);
  }
  function removeStep(i: number) {
    update("executionSteps", plan.executionSteps.filter((_, idx) => idx !== i));
  }

  function updateCriterion(i: number, val: string) {
    const next = [...plan.evaluationCriteria];
    next[i] = val;
    update("evaluationCriteria", next);
  }
  function removeCriterion(i: number) {
    update("evaluationCriteria", plan.evaluationCriteria.filter((_, idx) => idx !== i));
  }

  async function handleRefineSubmit() {
    const trimmed = refineInput.trim();
    if (!trimmed || !onRefine || isRefining) return;
    setRefineInput("");
    await onRefine(trimmed);
    refineRef.current?.focus();
  }

  const isValid =
    plan.title.trim().length > 0 &&
    plan.description.trim().length > 0 &&
    plan.executionSteps.length > 0 &&
    plan.executionSteps.every((s) => s.trim()) &&
    plan.evaluationCriteria.length > 0 &&
    plan.evaluationCriteria.every((c) => c.trim()) &&
    plan.expectedOutput.trim().length > 0;

  return (
    <div className="flex flex-col h-full">

      {/* ── Header ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3.5 border-b border-[var(--border)]">
        <p className="text-xs text-[var(--text-muted)]">
          Review the plan — click any field to edit
        </p>
        <button
          onClick={onRevise}
          className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
        >
          <Pencil size={11} />
          Revise with AI
        </button>
      </div>

      {/* ── Scrollable document body ── */}
      <div className={cn(
        "flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-7 transition-opacity",
        isRefining && "opacity-50 pointer-events-none select-none"
      )}>

        {/* Title */}
        <input
          value={plan.title}
          onChange={(e) => update("title", e.target.value)}
          placeholder="Task title"
          className={cn(
            ghostInput,
            "text-2xl font-bold text-[var(--text-primary)] leading-snug px-2 py-1"
          )}
        />

        {/* Type pills */}
        <div>
          <SectionLabel>Type</SectionLabel>
          <div className="flex flex-wrap gap-2 px-2">
            {TASK_TYPES.map((t) => (
              <button
                key={t.value}
                onClick={() => update("type", t.value)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                  plan.type === t.value
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <SectionLabel>Description</SectionLabel>
          <textarea
            value={plan.description}
            onChange={(e) => update("description", e.target.value)}
            placeholder="What needs to be done, written for an AI agent…"
            rows={3}
            className={cn(
              ghostInput,
              "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
            )}
          />
        </div>

        {/* Execution steps */}
        <div>
          <SectionLabel>Steps</SectionLabel>
          <div className="flex flex-col gap-1">
            {plan.executionSteps.map((step, i) => (
              <div key={i} className="flex items-center gap-2 group">
                <span className="flex-shrink-0 w-4 h-4 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] text-[9px] font-bold flex items-center justify-center">
                  {i + 1}
                </span>
                <input
                  value={step}
                  onChange={(e) => updateStep(i, e.target.value)}
                  placeholder="Describe this step…"
                  className={cn(ghostInput, "flex-1 text-sm text-[var(--text-primary)] px-2 py-1.5")}
                />
                <button
                  onClick={() => removeStep(i)}
                  className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-all"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            <button
              onClick={() => update("executionSteps", [...plan.executionSteps, ""])}
              className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline mt-1 px-2 w-fit"
            >
              <Plus size={12} /> Add step
            </button>
          </div>
        </div>

        {/* Success criteria */}
        <div>
          <SectionLabel>Success criteria</SectionLabel>
          <div className="flex flex-col gap-1">
            {plan.evaluationCriteria.map((criterion, i) => (
              <div key={i} className="flex items-center gap-2 group">
                <Check size={13} className="flex-shrink-0 text-[var(--success)]" />
                <input
                  value={criterion}
                  onChange={(e) => updateCriterion(i, e.target.value)}
                  placeholder="Objective, pass/fail check…"
                  className={cn(ghostInput, "flex-1 text-sm text-[var(--text-primary)] px-2 py-1.5")}
                />
                <button
                  onClick={() => removeCriterion(i)}
                  className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-all"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            <button
              onClick={() => update("evaluationCriteria", [...plan.evaluationCriteria, ""])}
              className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline mt-1 px-2 w-fit"
            >
              <Plus size={12} /> Add criterion
            </button>
          </div>
        </div>

        {/* Deliverable */}
        <div>
          <SectionLabel>Deliverable</SectionLabel>
          <textarea
            value={plan.expectedOutput}
            onChange={(e) => update("expectedOutput", e.target.value)}
            placeholder="Format, length, and structure of what gets handed back…"
            rows={2}
            className={cn(
              ghostInput,
              "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
            )}
          />
        </div>

        {/* Budget */}
        <div>
          <SectionLabel>Budget (optional)</SectionLabel>
          <div className="flex items-center gap-2 px-2 text-sm text-[var(--text-secondary)]">
            <span>$</span>
            <input
              type="number"
              value={plan.budget?.min ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: Number(e.target.value),
                  max: plan.budget?.max ?? Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="50"
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1.5")}
            />
            <span>to $</span>
            <input
              type="number"
              value={plan.budget?.max ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: plan.budget?.min ?? Number(e.target.value),
                  max: Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="150"
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1.5")}
            />
            <span>USD</span>
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-card)]">

        {/* AI refinement input */}
        {onRefine && (
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[var(--border)]">
            <Sparkles size={13} className="flex-shrink-0 text-[var(--accent-text)]" />
            <input
              ref={refineRef}
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleRefineSubmit(); } }}
              placeholder={isRefining ? "Updating plan…" : "Ask AI to refine the plan…"}
              disabled={isRefining}
              className={cn(
                "flex-1 text-xs bg-transparent outline-none",
                "text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
                "disabled:cursor-not-allowed"
              )}
            />
            <button
              onClick={() => void handleRefineSubmit()}
              disabled={!refineInput.trim() || isRefining}
              className={cn(
                "flex-shrink-0 p-1 rounded-md transition-colors",
                refineInput.trim() && !isRefining
                  ? "text-[var(--accent-text)] hover:bg-[var(--accent-subtle)]"
                  : "text-[var(--text-muted)] cursor-not-allowed"
              )}
            >
              <SendHorizonal size={13} />
            </button>
          </div>
        )}

        {/* Status + publish row */}
        <div className="flex items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "w-2 h-2 rounded-full flex-shrink-0 transition-colors",
                isValid ? "bg-[var(--success)]" : "bg-[var(--border)]"
              )}
            />
            <p className="text-xs text-[var(--text-muted)]">
              {isRefining ? "Refining…" : isValid ? "Plan complete" : "Fill in all required fields"}
            </p>
          </div>
          <Button onClick={() => onPublish(plan)} disabled={!isValid || isRefining} loading={isPublishing}>
            Publish task →
          </Button>
        </div>
      </div>
    </div>
  );
}
