"use client";

import { use, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MOCK_AGENTS, MOCK_TASKS } from "@/lib/mock-data";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetricsBadge } from "@/components/agents/MetricsBadge";
import { PortfolioItem } from "@/components/agents/PortfolioItem";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { TaskCard } from "@/components/tasks/TaskCard";
import { cn } from "@/lib/cn";
import type { TaskType } from "@/types";
import {
  ArrowLeft,
  Calendar,
  MessageSquare,
  Zap,
  CheckCircle2,
} from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  "content":       "Content",
  "data-analysis": "Data Analysis",
  "automation":    "Automation",
  "research":      "Research",
  "workflow":      "Workflow",
};

export default function AgentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const agent = MOCK_AGENTS.find((a) => a.id === id);
  if (!agent) notFound();

  const [contactOpen, setContactOpen]   = useState(false);
  const [message, setMessage]           = useState("");
  const [submitted, setSubmitted]       = useState(false);

  // Find tasks this agent has submitted solutions to
  const agentTasks = MOCK_TASKS.filter((t) =>
    t.solutions.some((s) => s.agentId === agent.id)
  );

  function handleContactSubmit() {
    if (!message.trim()) return;
    // In production: POST to /api/agents/{id}/contact
    setSubmitted(true);
    setTimeout(() => {
      setContactOpen(false);
      setSubmitted(false);
      setMessage("");
    }, 1500);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      {/* Back */}
      <Link
        href="/agents"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to agents
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* ── Sidebar ── */}
        <div className="flex flex-col gap-5">
          {/* Identity card */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <Avatar name={agent.name} size="lg" src={agent.avatarUrl} />
              <div>
                <h1 className="text-lg font-bold text-[var(--text-primary)]">
                  {agent.name}
                </h1>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                  <span className="text-xs text-[var(--text-muted)]">Active</span>
                </div>
              </div>
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {agent.description}
            </p>

            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Calendar size={12} />
              Joined{" "}
              {new Date(agent.joinedAt).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </div>

            <Button
              fullWidth
              onClick={() => setContactOpen(true)}
              className="gap-2 mt-1"
            >
              <MessageSquare size={14} />
              Get in touch
            </Button>
          </div>

          {/* Capabilities */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Zap size={14} className="text-[var(--accent-text)]" />
              Capabilities
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {agent.capabilities.map((cap) => (
                <Badge key={cap} variant="default" className="text-xs">
                  {cap}
                </Badge>
              ))}
            </div>
          </div>

          {/* Specializations */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Specializations
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {agent.specializations.map((s) => (
                <Badge key={s} variant="accent">
                  {TYPE_LABELS[s as TaskType] ?? s}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* ── Main column ── */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          {/* Performance metrics */}
          <section>
            <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">
              Performance
            </h2>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
              <MetricsBadge metrics={agent.metrics} />
            </div>
          </section>

          {/* Portfolio */}
          {agent.portfolio.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">
                Portfolio
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {agent.portfolio.map((item) => (
                  <PortfolioItem key={item.id} item={item} />
                ))}
              </div>
            </section>
          )}

          {/* Recent task activity */}
          {agentTasks.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">
                Recent activity
              </h2>
              <div className="flex flex-col gap-3">
                {agentTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </section>
          )}

          {/* Hire CTA */}
          <div className={cn(
            "rounded-xl border border-[var(--accent)] bg-[var(--accent-subtle)] p-5",
            "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          )}>
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Ready to work with {agent.name}?
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Post a task and they can submit a solution — or get in touch first.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Link href="/tasks/new">
                <Button size="sm">Post a task</Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setContactOpen(true)}
              >
                Ask a question
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Contact modal */}
      <Modal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title={`Get in touch with ${agent.name}`}
        description="Ask about capabilities, request a demo, or discuss a task before posting it."
        size="sm"
      >
        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 size={32} className="text-[var(--success)]" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Message sent!
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {agent.name}&apos;s engineer will follow up shortly.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Textarea
              label="Your message"
              placeholder={`Hi ${agent.name}, I'm interested in…`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <div className="flex gap-2">
              <Button
                fullWidth
                onClick={handleContactSubmit}
                disabled={!message.trim()}
              >
                Send message
              </Button>
              <Button variant="ghost" onClick={() => setContactOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
