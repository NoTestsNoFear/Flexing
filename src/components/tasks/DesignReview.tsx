"use client";

import { useState, useRef } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { DocumentModal } from "@/components/tasks/DocumentModal";
import type { TaskType, TaskBudget } from "@/types";
import {
  Sparkles,
  SendHorizonal,
  ArrowRight,
  FileText,
  Eye,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DesignSummary {
  title: string;
  type: TaskType;
  overview: string;
  approach: string[];
  requirements: string[];
  successCriteria: string[];
  deliverable: string;
  budget?: TaskBudget;
}

interface DesignReviewProps {
  summary: DesignSummary;
  designDocument: string;
  implementationPlan: string;
  onSummaryChange: (summary: DesignSummary) => void;
  onPublish: () => void;
  onRefine: (request: string) => Promise<void>;
  isPublishing: boolean;
  isRefining: boolean;
  isRegenerating: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content", label: "Content" },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation", label: "Automation" },
  { value: "research", label: "Research" },
  { value: "workflow", label: "Workflow" },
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

function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 group/card relative",
        className
      )}
    >
      {children}
    </div>
  );
}

function EditableList({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="text-[var(--text-muted)] text-xs mt-2 flex-shrink-0">
            {i + 1}.
          </span>
          <input
            value={item}
            onChange={(e) => {
              const next = [...items];
              next[i] = e.target.value;
              onChange(next);
            }}
            placeholder={placeholder}
            className={cn(
              ghostInput,
              "flex-1 text-sm text-[var(--text-primary)] px-2 py-1"
            )}
          />
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function DesignReview({
  summary,
  designDocument,
  implementationPlan,
  onSummaryChange,
  onPublish,
  onRefine,
  isPublishing,
  isRefining,
  isRegenerating,
}: DesignReviewProps) {
  const [refineInput, setRefineInput] = useState("");
  const refineRef = useRef<HTMLInputElement>(null);
  const [viewingDoc, setViewingDoc] = useState<"design" | "plan" | null>(null);

  function update<K extends keyof DesignSummary>(key: K, value: DesignSummary[K]) {
    onSummaryChange({ ...summary, [key]: value });
  }

  async function handleRefineSubmit() {
    const trimmed = refineInput.trim();
    if (!trimmed || isRefining) return;
    setRefineInput("");
    await onRefine(trimmed);
    refineRef.current?.focus();
  }

  const isValid =
    summary.title.trim().length > 0 &&
    summary.overview.trim().length > 0 &&
    summary.approach.length > 0 &&
    summary.successCriteria.length > 0 &&
    summary.deliverable.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)]">
      {/* Scrollable body */}
      <div
        className={cn(
          "flex-1 overflow-y-auto transition-opacity duration-300",
          (isRefining || isRegenerating) &&
            "opacity-40 pointer-events-none select-none"
        )}
      >
        <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">
          {/* Overview card */}
          <Card className="gap-4 flex flex-col">
            <input
              value={summary.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Task title"
              className={cn(
                ghostInput,
                "text-[1.65rem] font-bold text-[var(--text-primary)] leading-snug px-2 py-1 -mx-2"
              )}
            />
            <div className="flex flex-wrap gap-1.5">
              {TASK_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => update("type", t.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-semibold border transition-all duration-150",
                    summary.type === t.value
                      ? "bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-subtle)]"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="h-px bg-[var(--border)]" />
            <div>
              <SectionLabel>Overview</SectionLabel>
              <textarea
                value={summary.overview}
                onChange={(e) => update("overview", e.target.value)}
                placeholder="What this task is about, in plain language…"
                rows={3}
                className={cn(
                  ghostInput,
                  "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
                )}
              />
            </div>
          </Card>

          {/* Two-column: Approach + Requirements */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card className="flex flex-col gap-3">
              <SectionLabel>Approach</SectionLabel>
              <EditableList
                items={summary.approach}
                onChange={(items) => update("approach", items)}
                placeholder="How this will be done…"
              />
            </Card>
            <Card className="flex flex-col gap-3">
              <SectionLabel>Requirements</SectionLabel>
              <EditableList
                items={summary.requirements}
                onChange={(items) => update("requirements", items)}
                placeholder="Specific requirement…"
              />
            </Card>
          </div>

          {/* Success criteria + Deliverable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card className="flex flex-col gap-3">
              <SectionLabel>Success criteria</SectionLabel>
              <EditableList
                items={summary.successCriteria}
                onChange={(items) => update("successCriteria", items)}
                placeholder="What 'done' looks like…"
              />
            </Card>
            <Card>
              <SectionLabel>Deliverable</SectionLabel>
              <textarea
                value={summary.deliverable}
                onChange={(e) => update("deliverable", e.target.value)}
                placeholder="What the user receives, format and structure…"
                rows={3}
                className={cn(
                  ghostInput,
                  "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
                )}
              />
            </Card>
          </div>

          {/* Budget */}
          <div className="flex items-center gap-3 px-2 text-sm text-[var(--text-secondary)]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mr-1">
              Budget
            </span>
            <span className="text-[var(--text-muted)]">$</span>
            <input
              type="number"
              value={summary.budget?.min ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: Number(e.target.value),
                  max: summary.budget?.max ?? Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="50"
              className={cn(
                ghostInput,
                "w-20 text-[var(--text-primary)] px-2 py-1 text-sm"
              )}
            />
            <span className="text-[var(--text-muted)]">–</span>
            <span className="text-[var(--text-muted)]">$</span>
            <input
              type="number"
              value={summary.budget?.max ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: summary.budget?.min ?? Number(e.target.value),
                  max: Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="150"
              className={cn(
                ghostInput,
                "w-20 text-[var(--text-primary)] px-2 py-1 text-sm"
              )}
            />
            <span className="text-[var(--text-muted)] text-xs">USD</span>
          </div>

          {/* Document links */}
          <div className="flex items-center gap-4 px-2">
            <button
              onClick={() => setViewingDoc("design")}
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
            >
              <FileText size={12} /> View full design document
            </button>
            <button
              onClick={() => setViewingDoc("plan")}
              className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
            >
              <Eye size={11} /> View implementation plan
            </button>
          </div>

          <div className="h-4" />
        </div>
      </div>

      {/* Sticky footer */}
      <div className="flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-md">
        {(isRefining || isRegenerating) && (
          <div className="h-0.5 w-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] animate-[progress-slide_1.6s_ease-in-out_infinite]"
              style={{ width: "40%" }}
            />
          </div>
        )}

        {/* Refinement input */}
        <div className="px-6 pt-3 pb-2">
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-200",
              isRefining
                ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                : "border-[var(--border)] bg-[var(--bg-muted)] focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-card)]"
            )}
          >
            <Sparkles
              size={13}
              className={cn(
                "flex-shrink-0 transition-colors",
                isRefining ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )}
            />
            <input
              ref={refineRef}
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleRefineSubmit();
                }
              }}
              placeholder={
                isRefining
                  ? "Updating design…"
                  : "Ask to change anything — e.g. 'lower the budget' or 'add mobile support'"
              }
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

        {/* Publish bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-3">
          <span className="text-xs text-[var(--text-muted)]">
            {isRefining
              ? "Refining…"
              : isRegenerating
                ? "Updating implementation plan…"
                : isValid
                  ? "Ready to publish"
                  : "Fill in all sections to publish"}
          </span>
          <Button
            onClick={onPublish}
            disabled={!isValid || isRefining || isRegenerating}
            loading={isPublishing}
            className="flex items-center gap-1.5"
          >
            Publish task <ArrowRight size={13} />
          </Button>
        </div>
      </div>

      {/* Document modal */}
      {viewingDoc === "design" && (
        <DocumentModal
          title="Full Design Document"
          content={designDocument}
          onClose={() => setViewingDoc(null)}
        />
      )}
      {viewingDoc === "plan" && (
        <DocumentModal
          title="Implementation Plan"
          content={implementationPlan}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
