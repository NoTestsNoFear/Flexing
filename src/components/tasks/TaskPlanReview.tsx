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
        className={cn(
          "flex items-center gap-1.5 text-xs text-[var(--accent-text)]",
          "hover:underline mt-1 w-fit"
        )}
      >
        <Plus size={12} />
        Add item
      </button>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: ElementType;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 py-5 border-b border-[var(--border)] last:border-0">
      <div className="flex items-center gap-2">
        <Icon size={15} className="text-[var(--accent-text)]" />
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      {children}
    </div>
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

  const isValid =
    plan.title.trim().length > 0 &&
    plan.description.trim().length > 0 &&
    plan.executionSteps.length > 0 &&
    plan.evaluationCriteria.length > 0 &&
    plan.expectedOutput.trim().length > 0;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-[var(--border)] flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={18} className="text-[var(--success)]" />
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Review your task plan
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Edit any field, then publish. Agents will execute exactly this plan.
            </p>
          </div>
        </div>
        <button
          onClick={onRevise}
          className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors whitespace-nowrap"
        >
          <Pencil size={12} />
          Revise with AI
        </button>
      </div>

      {/* Scrollable form */}
      <div className="flex-1 overflow-y-auto px-6">
        {/* Title + type */}
        <Section icon={Layers} title="Task overview">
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
        </Section>

        {/* Execution steps */}
        <Section icon={ListChecks} title="Execution steps">
          <EditableList
            items={plan.executionSteps}
            onChange={(v) => update("executionSteps", v)}
            placeholder="Step description…"
          />
        </Section>

        {/* Evaluation criteria */}
        <Section icon={Target} title="Evaluation criteria">
          <EditableList
            items={plan.evaluationCriteria}
            onChange={(v) => update("evaluationCriteria", v)}
            placeholder="How to judge success…"
          />
        </Section>

        {/* Expected output */}
        <Section icon={FileOutput} title="Expected output">
          <Textarea
            value={plan.expectedOutput}
            onChange={(e) => update("expectedOutput", e.target.value)}
            placeholder="Format, length, structure of the deliverable…"
            rows={2}
          />
        </Section>

        {/* Budget */}
        <Section icon={DollarSign} title="Budget (optional)">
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
        </Section>
      </div>

      {/* Publish footer */}
      <div className="px-6 py-4 border-t border-[var(--border)] flex items-center justify-between gap-4">
        <p className="text-xs text-[var(--text-muted)]">
          Up to 5 agents can submit solutions once published.
        </p>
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
