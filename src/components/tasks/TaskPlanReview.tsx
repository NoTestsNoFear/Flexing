"use client";

import { useState, useRef } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import type { TaskPlan, TaskType } from "@/types";
import { Plus, X, Check, Sparkles, SendHorizonal, ArrowRight } from "lucide-react";

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content",       label: "Content"       },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation",    label: "Automation"    },
  { value: "research",      label: "Research"      },
  { value: "workflow",      label: "Workflow"      },
];

const ghostInput =
  "w-full bg-transparent outline-none transition-all duration-150 rounded-lg " +
  "hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-muted)] " +
  "focus:ring-1 focus:ring-[var(--accent)] " +
  "placeholder:text-[var(--text-muted)]";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-3">
      {children}
    </p>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(
      "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5",
      className
    )}>
      {children}
    </div>
  );
}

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
    setPlan((p) => {
      const next = { ...p, [key]: value };
      onPlanChange?.(next);
      return next;
    });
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

  const filled = [
    plan.title.trim(),
    plan.description.trim(),
    plan.executionSteps.length > 0 && plan.executionSteps.every((s) => s.trim()),
    plan.evaluationCriteria.length > 0 && plan.evaluationCriteria.every((c) => c.trim()),
    plan.expectedOutput.trim(),
  ].filter(Boolean).length;
  const total = 5;

  const isValid =
    plan.title.trim().length > 0 &&
    plan.description.trim().length > 0 &&
    plan.executionSteps.length > 0 &&
    plan.executionSteps.every((s) => s.trim()) &&
    plan.evaluationCriteria.length > 0 &&
    plan.evaluationCriteria.every((c) => c.trim()) &&
    plan.expectedOutput.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)]">

      {/* ── Scrollable body ── */}
      <div className={cn(
        "flex-1 overflow-y-auto transition-opacity duration-300",
        isRefining && "opacity-40 pointer-events-none select-none"
      )}>
        <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">

          {/* ── Hero: title + type + description ── */}
          <Card className="gap-4 flex flex-col">
            {/* Title */}
            <input
              value={plan.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Task title"
              className={cn(
                ghostInput,
                "text-[1.65rem] font-bold text-[var(--text-primary)] leading-snug px-2 py-1 -mx-2"
              )}
            />

            {/* Type pills */}
            <div className="flex flex-wrap gap-1.5">
              {TASK_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => update("type", t.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-semibold border transition-all duration-150",
                    plan.type === t.value
                      ? "bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-subtle)]"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="h-px bg-[var(--border)]" />

            {/* Description */}
            <div>
              <SectionLabel>What needs to be done</SectionLabel>
              <textarea
                value={plan.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Describe the task for an AI agent…"
                rows={3}
                className={cn(
                  ghostInput,
                  "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
                )}
              />
            </div>
          </Card>

          {/* ── Two-column: Steps + Criteria ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

            {/* Steps */}
            <Card className="flex flex-col gap-3">
              <SectionLabel>Execution steps</SectionLabel>
              <div className="flex flex-col">
                {plan.executionSteps.map((step, i) => (
                  <div key={i} className="relative flex items-start gap-3 group pb-3">
                    {/* Timeline line */}
                    {i < plan.executionSteps.length - 1 && (
                      <div className="absolute left-[13px] top-6 bottom-0 w-px bg-[var(--border)]" />
                    )}
                    {/* Circle badge */}
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] text-[10px] font-bold flex items-center justify-center ring-2 ring-[var(--bg-card)] z-10">
                      {i + 1}
                    </div>
                    <input
                      value={step}
                      onChange={(e) => updateStep(i, e.target.value)}
                      placeholder="Describe this step…"
                      className={cn(ghostInput, "flex-1 text-sm text-[var(--text-primary)] px-2 py-1 mt-0.5")}
                    />
                    <button
                      onClick={() => removeStep(i)}
                      className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-all mt-0.5"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => update("executionSteps", [...plan.executionSteps, ""])}
                  className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline mt-1 ml-10 w-fit"
                >
                  <Plus size={11} /> Add step
                </button>
              </div>
            </Card>

            {/* Criteria */}
            <Card className="flex flex-col gap-3">
              <SectionLabel>Success criteria</SectionLabel>
              <div className="flex flex-col gap-1.5">
                {plan.evaluationCriteria.map((criterion, i) => (
                  <div key={i} className="flex items-start gap-2.5 group">
                    <div className="flex-shrink-0 w-4 h-4 rounded-full bg-[var(--success-subtle,_hsl(142_72%_95%))] flex items-center justify-center mt-1.5">
                      <Check size={9} className="text-[var(--success)]" strokeWidth={3} />
                    </div>
                    <input
                      value={criterion}
                      onChange={(e) => updateCriterion(i, e.target.value)}
                      placeholder="Objective, pass/fail check…"
                      className={cn(ghostInput, "flex-1 text-sm text-[var(--text-primary)] px-2 py-1")}
                    />
                    <button
                      onClick={() => removeCriterion(i)}
                      className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-all"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => update("evaluationCriteria", [...plan.evaluationCriteria, ""])}
                  className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline mt-1 ml-6 w-fit"
                >
                  <Plus size={11} /> Add criterion
                </button>
              </div>
            </Card>
          </div>

          {/* ── Deliverable ── */}
          <Card>
            <SectionLabel>Expected deliverable</SectionLabel>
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
          </Card>

          {/* ── Budget ── */}
          <div className="flex items-center gap-3 px-2 text-sm text-[var(--text-secondary)]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mr-1">Budget</span>
            <span className="text-[var(--text-muted)]">$</span>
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
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1 text-sm")}
            />
            <span className="text-[var(--text-muted)]">–</span>
            <span className="text-[var(--text-muted)]">$</span>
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
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1 text-sm")}
            />
            <span className="text-[var(--text-muted)] text-xs">USD · optional</span>
          </div>

          {/* Bottom padding so content clears the sticky footer */}
          <div className="h-4" />
        </div>
      </div>

      {/* ── Sticky footer ── */}
      <div className="flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-md">

        {/* Refining progress bar */}
        {isRefining && (
          <div className="h-0.5 w-full bg-[var(--border)] overflow-hidden">
            <div className="h-full bg-[var(--accent)] animate-[progress-slide_1.6s_ease-in-out_infinite]" style={{ width: "40%" }} />
          </div>
        )}

        {/* AI refinement input — hidden in form (manual entry) phase */}
        {!hideRefine && onRefine && (
          <div className="px-6 pt-3 pb-2">
            <div className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-200",
              isRefining
                ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                : "border-[var(--border)] bg-[var(--bg-muted)] focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-card)]"
            )}>
              <Sparkles size={13} className={cn(
                "flex-shrink-0 transition-colors",
                isRefining ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )} />
              <input
                ref={refineRef}
                value={refineInput}
                onChange={(e) => setRefineInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleRefineSubmit(); } }}
                placeholder={isRefining ? "Updating plan\u2026" : "Ask AI to change anything \u2014 e.g. \u201Cadd a QA step\u201D or \u201Cmake it shorter\u201D"}
                disabled={isRefining}
                className="flex-1 text-xs bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed"
              />
              <button
                onClick={() => void handleRefineSubmit()}
                disabled={!refineInput.trim() || isRefining}
                className={cn(
                  "flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center transition-all",
                  refineInput.trim() && !isRefining
                    ? "bg-[var(--accent)] text-white hover:opacity-90"
                    : "bg-transparent text-[var(--text-muted)] cursor-not-allowed"
                )}
              >
                <SendHorizonal size={11} />
              </button>
            </div>
          </div>
        )}

        {/* Completion bar + publish */}
        <div className="flex items-center justify-between gap-4 px-6 py-3">
          {/* Completion */}
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {Array.from({ length: total }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1 w-5 rounded-full transition-all duration-300",
                    i < filled ? "bg-[var(--accent)]" : "bg-[var(--border)]"
                  )}
                />
              ))}
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {isRefining ? "Refining…" : isValid ? "Ready to publish" : `${filled}/${total} sections complete`}
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onRevise}
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors px-2 py-1"
            >
              {backLabel}
            </button>
            <Button
              onClick={() => onPublish(plan)}
              disabled={!isValid || isRefining}
              loading={isPublishing}
              className="flex items-center gap-1.5"
            >
              Publish task <ArrowRight size={13} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
