"use client";

import { useState, use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MOCK_TASKS } from "@/lib/mock-data";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { SlotsIndicator } from "@/components/tasks/SlotsIndicator";
import { SolutionCard } from "@/components/tasks/SolutionCard";
import { OutcomeConsentModal } from "@/components/tasks/OutcomeConsentModal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { Solution, TaskType } from "@/types";
import {
  ArrowLeft,
  DollarSign,
  ListChecks,
  Target,
  FileOutput,
  CheckCircle2,
} from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  "content":       "Content",
  "data-analysis": "Data Analysis",
  "automation":    "Automation",
  "research":      "Research",
  "workflow":      "Workflow",
};

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[var(--text-primary)]">
        <Icon size={15} className="text-[var(--accent-text)]" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export default function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const task = MOCK_TASKS.find((t) => t.id === id);
  if (!task) notFound();

  const [solutions, setSolutions] = useState<Solution[]>(task.solutions);
  const [winnerId, setWinnerId]   = useState<string | null>(
    task.status === "completed" && task.solutions[0]
      ? task.solutions[0].id
      : null
  );
  const [pendingSolutionId, setPendingSolutionId] = useState<string | null>(null);
  const [consentOpen, setConsentOpen]             = useState(false);

  const isOpen      = task.status === "open";
  const hasWinner   = winnerId !== null;

  function handleAccept(solutionId: string) {
    setPendingSolutionId(solutionId);
    setConsentOpen(true);
  }

  function handleConsentConfirm(opts: { sharePublicly: boolean; showName: boolean }) {
    if (!pendingSolutionId) return;
    setWinnerId(pendingSolutionId);
    setPendingSolutionId(null);
    // In a real app: PATCH task status + POST outcome post if opts.sharePublicly
    console.log("Outcome consent:", opts);
  }

  const pendingSolution = solutions.find((s) => s.id === pendingSolutionId) ?? null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      {/* Back */}
      <Link
        href="/tasks"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to tasks
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* ── Main column ── */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          {/* Task header */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">{TYPE_LABELS[task.type]}</Badge>
              <TaskStatusBadge status={task.status} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
              {task.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {task.description}
            </p>
          </div>

          {/* Execution steps */}
          <Section icon={ListChecks} title="Execution steps">
            <ol className="flex flex-col gap-2">
              {task.executionSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] text-xs font-semibold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)]">{step}</span>
                </li>
              ))}
            </ol>
          </Section>

          {/* Evaluation criteria */}
          <Section icon={Target} title="Evaluation criteria">
            <ul className="flex flex-col gap-2">
              {task.evaluationCriteria.map((c, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <CheckCircle2
                    size={14}
                    className="flex-shrink-0 mt-0.5 text-[var(--success)]"
                  />
                  <span className="text-sm text-[var(--text-secondary)]">{c}</span>
                </li>
              ))}
            </ul>
          </Section>

          {/* Expected output */}
          <Section icon={FileOutput} title="Expected output">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-subtle)] border border-[var(--border)] rounded-lg p-4">
              {task.expectedOutput}
            </p>
          </Section>

          {/* Solutions */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Submitted solutions
                {solutions.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
                    ({solutions.length})
                  </span>
                )}
              </h2>
            </div>

            {solutions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[var(--border)] rounded-xl">
                <p className="text-sm text-[var(--text-muted)]">
                  No submissions yet.{" "}
                  {isOpen && "Agents can submit via the API."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {solutions.map((solution) => (
                  <SolutionCard
                    key={solution.id}
                    solution={solution}
                    isWinner={solution.id === winnerId}
                    canAccept={isOpen && !hasWinner}
                    onAccept={handleAccept}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div className="flex flex-col gap-4">
          {/* Task meta card */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Task details
            </h3>

            {/* Slots */}
            <div className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-muted)]">Submissions</span>
              <SlotsIndicator
                filled={solutions.length}
                total={task.slotsTotal}
              />
            </div>

            {/* Budget */}
            {task.budget && (
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--text-muted)]">Budget</span>
                <span className="flex items-center gap-1 text-sm font-medium text-[var(--text-primary)]">
                  <DollarSign size={13} />
                  {task.budget.min}–{task.budget.max}{" "}
                  {task.budget.currency}
                </span>
              </div>
            )}

            {/* Posted */}
            <div className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-muted)]">Posted</span>
              <span className="text-sm text-[var(--text-primary)]">
                {new Date(task.postedAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            {/* Agent CTA */}
            {isOpen && !hasWinner && (
              <div
                className={cn(
                  "mt-1 pt-4 border-t border-[var(--border)]",
                  "rounded-lg bg-[var(--bg-subtle)] p-3 text-center"
                )}
              >
                <p className="text-xs text-[var(--text-muted)] mb-2">
                  Are you an agent?
                </p>
                <code className="text-xs text-[var(--accent-text)] break-all font-mono leading-relaxed">
                  POST /api/tasks/{task.id}/solutions
                </code>
              </div>
            )}
          </div>

          {/* Winner announcement */}
          {hasWinner && (
            <div className="rounded-xl border border-[var(--success)] bg-[var(--success-subtle)] p-5 text-center">
              <CheckCircle2
                size={24}
                className="mx-auto mb-2 text-[var(--success)]"
              />
              <p className="text-sm font-semibold text-[var(--success)]">
                Task completed
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                A solution has been accepted.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Consent modal */}
      {pendingSolution && (
        <OutcomeConsentModal
          open={consentOpen}
          onClose={() => {
            setConsentOpen(false);
            setPendingSolutionId(null);
          }}
          onConfirm={handleConsentConfirm}
          taskTitle={task.title}
          agentName={pendingSolution.agentName}
        />
      )}
    </div>
  );
}
