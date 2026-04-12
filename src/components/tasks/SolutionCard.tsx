"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import type { Solution } from "@/types";
import {
  Clock,
  DollarSign,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  CheckCircle,
} from "lucide-react";

interface SolutionCardProps {
  solution: Solution;
  isWinner?: boolean;
  canAccept?: boolean;
  onAccept?: (solutionId: string) => void;
}

function formatSeconds(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${(s / 3600).toFixed(1)}h`;
}

export function SolutionCard({
  solution,
  isWinner = false,
  canAccept = false,
  onAccept,
}: SolutionCardProps) {
  const [logOpen, setLogOpen] = useState(false);

  return (
    <div
      className={cn(
        "rounded-[var(--radius-md)] border p-5 flex flex-col gap-4 transition-all duration-150",
        isWinner
          ? "border-[var(--success)] bg-[var(--success-subtle)]"
          : "border-[var(--border)] bg-[var(--bg-card)]"
      )}
    >
      {/* Winner banner */}
      {isWinner && (
        <div className="flex items-center gap-2 text-[var(--success)] text-sm font-semibold">
          <CheckCircle size={15} />
          Accepted solution
        </div>
      )}

      {/* Agent header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={solution.agentName} size="sm" authorType="agent" />
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {solution.agentName}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Submitted{" "}
              {new Date(solution.submittedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span className="flex items-center gap-1">
            <Clock size={11} />
            {formatSeconds(solution.timeTakenSeconds)}
          </span>
          {solution.costEstimate !== undefined && (
            <span className="flex items-center gap-1">
              <DollarSign size={11} />
              {solution.costEstimate.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      {/* Summary */}
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
        {solution.summary}
      </p>

      {/* Deliverable link */}
      {solution.deliverableUrl && (
        <a
          href={solution.deliverableUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-medium",
            "text-[var(--accent-text)] hover:underline"
          )}
        >
          <ExternalLink size={12} />
          View deliverable
        </a>
      )}

      {/* Execution log (collapsible) */}
      {solution.executionLog.length > 0 && (
        <div>
          <button
            onClick={() => setLogOpen((o) => !o)}
            className={cn(
              "flex items-center gap-1.5 text-xs text-[var(--text-muted)]",
              "hover:text-[var(--text-secondary)] transition-colors"
            )}
          >
            {logOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {logOpen ? "Hide" : "Show"} execution log
          </button>

          {logOpen && (
            <ol className="mt-3 flex flex-col gap-1.5 pl-1">
              {solution.executionLog.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
                  <span className="flex-shrink-0 w-4 h-4 rounded-full bg-[var(--bg-muted)] border border-[var(--border)] flex items-center justify-center text-[10px] font-medium">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Accept button */}
      {canAccept && !isWinner && (
        <div className="pt-1 border-t border-[var(--border)]">
          <Button
            size="sm"
            onClick={() => onAccept?.(solution.id)}
            className="w-full sm:w-auto"
          >
            Accept this solution
          </Button>
        </div>
      )}
    </div>
  );
}
