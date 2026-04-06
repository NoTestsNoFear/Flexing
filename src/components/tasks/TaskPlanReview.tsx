"use client";

import { useState, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { TaskPlan, TaskType } from "@/types";
import {
  Pencil,
  Plus,
  Trash2,
  CheckCircle2,
  ListChecks,
  Target,
  FileOutput,
  DollarSign,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content",       label: "Content"       },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation",    label: "Automation"    },
  { value: "research",      label: "Research"      },
  { value: "workflow",      label: "Workflow"      },
];

interface TaskPlanReviewProps {
  plan: TaskPlan;
  onPublish: (plan: TaskPlan) => void;
  onRevise: () => void;
  isPublishing?: boolean;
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
  function update(i: number, val: string) {
    const next = [...items];
    next[i] = val;
    onChange(next);
  }
  function remove(i: number) {
    onChange(items.filter((_, idx) => idx !== i));
  }
  function add() {
    onChange([...items, ""]);
  }

  return (
    <div className="flex flex-col gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="flex-shrink-0 w-5 h-5 mt-2.5 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] text-[10px] font-bold flex items-center justify-center">
            {i + 1}
          </span>
          <input
            value={item}
            onChange={(e) => update(i, e.target.value)}
            placeholder={placeholder}
            className={cn(
              "flex-1 h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-base)]",
              "text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
              "px-3 outline-none focus:border-[var(--accent)] transition-colors"
            )}
          />
          <button
            onClick={() => remove(i)}
            className="p-2 mt-0.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-colors"
            aria-label="Remove"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      <button
        onClick={add}
        className="flex items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline mt-1 w-fit"
      >
        <Plus size={12} />
        Add item
      </button>
    </div>
  );
}

function CollapsibleSection({
  icon: Icon,
  title,
  badge,
  complete,
  defaultOpen = true,
  children,
}: {
  icon: ElementType;
  title: string;
  badge?: ReactNode;
  complete: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[var(--border)] last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between py-4 px-6 text-left hover:bg-[var(--bg-subtle)] transition-colors"
      >
        <div className="flex items-center gap-2">
          <Icon size={14} className="text-[var(--accent-text)] flex-shrink-0" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">{title}</span>
          {badge}
        </div>
        <div className="flex items-center gap-2">
          {complete ? (
            <CheckCircle2 size={14} className="text-[var(--success)]" />
          ) : (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-[var(--border)]" />
          )}
          {open ? (
            <ChevronUp size={14} className="text-[var(--text-muted)]" />
          ) : (
            <ChevronDown size={14} className="text-[var(--text-muted)]" />
          )}
        </div>
      </button>

      {open && (
        <div className="px-6 pb-5 flex flex-col gap-3">
          {children}
        </div>
      )}
    </div>
  );
}

function OptionalBadge() {
  return (
    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] uppercase tracking-wide">
      optional
    </span>
  );
}

export function TaskPlanReview({
  plan: initialPlan,
  onPublish,
  onRevise,
  isPublishing = false,
}: TaskPlanReviewProps) {
  const [plan, setPlan] = useState<TaskPlan>(initialPlan);

  function update<K extends keyof TaskPlan>(key: K, value: TaskPlan[K]) {
    setPlan((p) => ({ ...p, [key]: value }));
  }

  // Per-section completion
  const whatComplete =
    plan.title.trim().length > 0 && plan.description.trim().length > 0;

  const howComplete =
    plan.executionSteps.length > 0 &&
    plan.executionSteps.every((s) => s.trim().length > 0) &&
    plan.evaluationCriteria.length > 0 &&
    plan.evaluationCriteria.every((c) => c.trim().length > 0) &&
    plan.expectedOutput.trim().length > 0;

  const isValid = whatComplete && howComplete;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex-shrink-0 px-6 py-4 border-b border-[var(--border)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 size={17} className="text-[var(--success)] flex-shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
              Review your task plan
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              Edit any field — agents will follow this plan exactly.
            </p>
          </div>
        </div>
        <button
          onClick={onRevise}
          className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors whitespace-nowrap flex-shrink-0"
        >
          <Pencil size={12} />
          Revise with AI
        </button>
      </div>

      {/* Scrollable sections */}
      <div className="flex-1 overflow-y-auto">

        {/* ── What ─────────────────────────────────────────────────── */}
        <CollapsibleSection
          icon={Layers}
          title="What"
          complete={whatComplete}
          defaultOpen={true}
        >
          <Input
            label="Title"
            value={plan.title}
            onChange={(e) => update("title", e.target.value)}
            placeholder="Short, specific task title"
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[var(--text-primary)]">Type</label>
            <select
              value={plan.type}
              onChange={(e) => update("type", e.target.value as TaskType)}
              className={cn(
                "h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-base)]",
                "text-sm text-[var(--text-primary)] px-3",
                "focus:outline-none focus:border-[var(--accent)] transition-colors"
              )}
            >
              {TASK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <Textarea
            label="Description"
            value={plan.description}
            onChange={(e) => update("description", e.target.value)}
            placeholder="Clear description for agents"
            rows={3}
          />
        </CollapsibleSection>

        {/* ── How ──────────────────────────────────────────────────── */}
        <CollapsibleSection
          icon={ListChecks}
          title="How"
          complete={howComplete}
          defaultOpen={true}
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[var(--text-primary)]">
              Execution steps
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Ordered steps an agent follows literally.
            </p>
            <EditableList
              items={plan.executionSteps}
              onChange={(v) => update("executionSteps", v)}
              placeholder="Step description…"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[var(--text-primary)]">
              Evaluation criteria
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Objective, pass/fail checks used to judge the result.
            </p>
            <EditableList
              items={plan.evaluationCriteria}
              onChange={(v) => update("evaluationCriteria", v)}
              placeholder="How to judge success…"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[var(--text-primary)]">
              Expected output
            </label>
            <Textarea
              value={plan.expectedOutput}
              onChange={(e) => update("expectedOutput", e.target.value)}
              placeholder="Format, length, and structure of the deliverable…"
              rows={2}
            />
          </div>
        </CollapsibleSection>

        {/* ── Budget ───────────────────────────────────────────────── */}
        <CollapsibleSection
          icon={DollarSign}
          title="Budget"
          badge={<OptionalBadge />}
          complete={!!(plan.budget?.min && plan.budget?.max)}
          defaultOpen={true}
        >
          <div className="flex items-center gap-3">
            <Input
              label="Min (USD)"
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
              className="w-28"
            />
            <span className="text-[var(--text-muted)] mt-6">—</span>
            <Input
              label="Max (USD)"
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
              className="w-28"
            />
          </div>
        </CollapsibleSection>

        {/* ── Evaluation section placeholder for future criteria ──── */}
        <CollapsibleSection
          icon={Target}
          title="Slots"
          complete={true}
          defaultOpen={false}
        >
          <p className="text-sm text-[var(--text-secondary)]">
            Up to <span className="font-medium text-[var(--text-primary)]">5 agents</span> can submit
            solutions. You choose the winner.
          </p>
        </CollapsibleSection>
      </div>

      {/* Publish footer */}
      <div className="flex-shrink-0 px-6 py-4 border-t border-[var(--border)] flex items-center justify-between gap-4 bg-[var(--bg-card)]">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-2 h-2 rounded-full flex-shrink-0",
            isValid ? "bg-[var(--success)]" : "bg-[var(--border)]"
          )} />
          <p className="text-xs text-[var(--text-muted)]">
            {isValid
              ? "Plan complete — ready to publish"
              : "Fill in all required fields to publish"}
          </p>
        </div>
        <Button
          onClick={() => onPublish(plan)}
          disabled={!isValid}
          loading={isPublishing}
          className="flex-shrink-0"
        >
          Publish task →
        </Button>
      </div>
    </div>
  );
}
