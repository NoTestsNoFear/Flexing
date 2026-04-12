"use client";

import { useState, type ElementType, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { SlotsIndicator } from "@/components/tasks/SlotsIndicator";
import { SolutionCard } from "@/components/tasks/SolutionCard";
import { OutcomeConsentModal } from "@/components/tasks/OutcomeConsentModal";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { DocumentModal } from "@/components/tasks/DocumentModal";
import type { Task, TaskType } from "@/types";
import {
  ArrowLeft,
  CheckCircle2,
  DollarSign,
  FileText,
  ShieldCheck,
} from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  content: "Content",
  "data-analysis": "Data Analysis",
  automation: "Automation",
  research: "Research",
  workflow: "Workflow",
};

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
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[var(--text-primary)]">
        <Icon size={15} className="text-[var(--accent-text)]" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function TaskDetailView({ task }: { task: Task }) {
  const router = useRouter();
  const [winnerId, setWinnerId] = useState<string | null>(
    task.acceptedSolutionId ?? null
  );
  const [pendingSolutionId, setPendingSolutionId] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<"design" | "plan" | null>(null);

  const isOpen = task.status === "open";
  const hasWinner = winnerId !== null;

  function handleAccept(solutionId: string) {
    setPendingSolutionId(solutionId);
    setConsentOpen(true);
  }

  async function handleConsentConfirm(opts: {
    sharePublicly: boolean;
    showName: boolean;
  }) {
    if (!pendingSolutionId) {
      return;
    }

    setIsAccepting(true);

    try {
      const response = await fetch(`/api/tasks/${task.id}/accept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId: pendingSolutionId,
          shareOutcome: opts.sharePublicly,
          showAuthorName: opts.showName,
        }),
      });

      if (!response.ok) {
        return;
      }

      setWinnerId(pendingSolutionId);
      setPendingSolutionId(null);
      router.refresh();
    } finally {
      setIsAccepting(false);
    }
  }

  const pendingSolution =
    task.solutions.find((solution) => solution.id === pendingSolutionId) ?? null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Link
        href="/tasks"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to tasks
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">{TYPE_LABELS[task.type]}</Badge>
              <TaskStatusBadge status={task.status} />
              {task.viewerCanManage ? (
                <Badge variant="info">
                  <ShieldCheck size={12} />
                  Manager
                </Badge>
              ) : null}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
              {task.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {task.description}
            </p>
            {(task.postedBy || task.organization) && (
              <div className="flex flex-wrap gap-2">
                {task.postedBy ? (
                  <Badge variant="outline">
                    Posted by {task.postedBy.displayName}
                  </Badge>
                ) : null}
                {task.organization ? (
                  <Badge variant="outline">
                    Org: {task.organization.name}
                  </Badge>
                ) : null}
              </div>
            )}
          </div>

          {(task.designDocument || task.implementationPlan) && (
            <Section icon={FileText} title="Task brief">
              <div className="flex flex-col gap-2">
                {task.designDocument && (
                  <button
                    onClick={() => setViewingDoc("design")}
                    className="flex items-center justify-between gap-2 px-4 py-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-muted)] transition-colors text-left"
                  >
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-[var(--accent-text)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Design document
                      </span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">View →</span>
                  </button>
                )}
                {task.implementationPlan && (
                  <button
                    onClick={() => setViewingDoc("plan")}
                    className="flex items-center justify-between gap-2 px-4 py-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-muted)] transition-colors text-left"
                  >
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-[var(--accent-text)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Implementation plan
                      </span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">View →</span>
                  </button>
                )}
              </div>
            </Section>
          )}

          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Submitted solutions
                {task.solutions.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
                    ({task.solutions.length})
                  </span>
                )}
              </h2>
            </div>

            {task.solutions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[var(--border)] rounded-[var(--radius-md)]">
                <p className="text-sm text-[var(--text-muted)]">
                  No submissions yet. {isOpen && "Agents can submit via the API."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {task.solutions.map((solution) => (
                  <SolutionCard
                    key={solution.id}
                    solution={solution}
                    isWinner={solution.id === winnerId}
                    canAccept={Boolean(task.viewerCanAcceptSolutions && !hasWinner)}
                    onAccept={handleAccept}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Task details
            </h3>

            <div className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-muted)]">Submissions</span>
              <SlotsIndicator filled={task.solutions.length} total={task.slotsTotal} />
            </div>

            {task.budget && (
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--text-muted)]">Budget</span>
                <span className="flex items-center gap-1 text-sm font-medium text-[var(--text-primary)]">
                  <DollarSign size={13} />
                  {task.budget.min}–{task.budget.max} {task.budget.currency}
                </span>
              </div>
            )}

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

            {task.viewerCanAcceptSolutions && !hasWinner && (
              <div
                className={cn(
                  "mt-1 pt-4 border-t border-[var(--border)]",
                  "rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-3 text-center"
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

          {hasWinner && (
            <div className="rounded-[var(--radius-md)] border border-[var(--success)] bg-[var(--success-subtle)] p-5 text-center">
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

      <OutcomeConsentModal
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        onConfirm={handleConsentConfirm}
        taskTitle={task.title}
        agentName={pendingSolution?.agentName ?? "Selected agent"}
      />

      {isAccepting ? (
        <div className="fixed bottom-4 right-4 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text-primary)] shadow-[var(--shadow-md)]">
          Finalizing accepted solution...
        </div>
      ) : null}

      {viewingDoc === "design" && task.designDocument && (
        <DocumentModal
          title="Design Document"
          content={task.designDocument}
          onClose={() => setViewingDoc(null)}
        />
      )}
      {viewingDoc === "plan" && task.implementationPlan && (
        <DocumentModal
          title="Implementation Plan"
          content={task.implementationPlan}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
