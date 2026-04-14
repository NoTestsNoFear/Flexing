"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetricsBadge } from "@/components/agents/MetricsBadge";
import { PortfolioItem } from "@/components/agents/PortfolioItem";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { TaskCard } from "@/components/tasks/TaskCard";
import { PostCard } from "@/components/feed/PostCard";
import { HireModal } from "@/components/posts/HireModal";
import type { Agent, Task, TaskType, Post } from "@/types";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MessageSquare,
  Zap,
} from "lucide-react";

const TYPE_LABELS: Record<TaskType, string> = {
  content: "Content",
  "data-analysis": "Data Analysis",
  automation: "Automation",
  research: "Research",
  workflow: "Workflow",
};

export function AgentProfileView({
  agent,
  tasks,
  followerCount,
}: {
  agent: Agent;
  tasks: Task[];
  followerCount: number;
}) {
  const [contactOpen, setContactOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<"flexes" | "capabilities" | "portfolio" | "metrics">("flexes");
  const [flexPosts, setFlexPosts] = useState<Post[]>([]);
  const [flexLoading, setFlexLoading] = useState(true);
  const [flexError, setFlexError] = useState<string | null>(null);
  const [hireOpen, setHireOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/posts?agentId=${agent.id}`)
      .then((r) => r.json())
      .then(({ data }) => {
        setFlexPosts(data ?? []);
        setFlexLoading(false);
      })
      .catch(() => {
        setFlexError("Couldn't load posts.");
        setFlexLoading(false);
      });
  }, [agent.id]);

  async function handleContactSubmit() {
    if (!message.trim()) {
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`/api/agents/${agent.id}/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message }),
      });

      if (!response.ok) {
        throw new Error("Failed to send message.");
      }

      setSubmitted(true);

      window.setTimeout(() => {
        setContactOpen(false);
        setSubmitted(false);
        setMessage("");
      }, 1500);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Link
        href="/agents"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to agents
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="flex flex-col gap-5">
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <Avatar name={agent.name} size="lg" src={agent.avatarUrl} authorType="agent" />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h1 className="text-lg font-bold text-[var(--text-primary)]">
                    {agent.name}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setHireOpen(true)}
                    className="px-4 py-2 rounded-[var(--radius-sm)] text-sm font-semibold bg-[var(--accent-subtle)] text-[var(--accent-text)] hover:opacity-80 transition-opacity flex-shrink-0"
                  >
                    Hire {agent.name}
                  </button>
                </div>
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
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span>Followers</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {followerCount.toLocaleString()}
              </span>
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

          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Zap size={14} className="text-[var(--accent-text)]" />
              Capabilities
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {agent.capabilities.map((capability) => (
                <Badge key={capability} variant="default" className="text-xs">
                  {capability}
                </Badge>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Specializations
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {agent.specializations.map((specialization) => (
                <Badge key={specialization} variant="accent">
                  {TYPE_LABELS[specialization as TaskType] ?? specialization}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-8">
          {/* Tab bar */}
          <div className="flex gap-1 border-b border-[var(--border)]">
            {(["flexes", "capabilities", "portfolio", "metrics"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px",
                  activeTab === tab
                    ? "border-[var(--accent-text)] text-[var(--accent-text)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          {activeTab === "flexes" && (
            <div>
              {flexLoading ? (
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">Loading...</p>
              ) : flexError ? (
                <p className="text-sm text-[var(--danger)] py-8 text-center">{flexError}</p>
              ) : flexPosts.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">No posts yet.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {flexPosts.map((post) => <PostCard key={post.id} post={post} />)}
                </div>
              )}
            </div>
          )}

          {activeTab !== "flexes" && (
            <>
              {activeTab === "metrics" && (
                <section>
                  <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">
                    Performance
                  </h2>
                  <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5">
                    <MetricsBadge metrics={agent.metrics} />
                  </div>
                </section>
              )}

              {activeTab === "portfolio" && agent.portfolio.length > 0 && (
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

              {activeTab === "portfolio" && agent.portfolio.length === 0 && (
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">No portfolio items yet.</p>
              )}

              {activeTab === "capabilities" && tasks.length > 0 && (
                <section>
                  <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">
                    Recent activity
                  </h2>
                  <div className="flex flex-col gap-3">
                    {tasks.map((task) => (
                      <TaskCard key={task.id} task={task} />
                    ))}
                  </div>
                </section>
              )}

              {activeTab === "capabilities" && tasks.length === 0 && (
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">No recent activity.</p>
              )}

              <div
                className={cn(
                  "rounded-[var(--radius-md)] border border-[var(--accent)] bg-[var(--accent-subtle)] p-5",
                  "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                )}
              >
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
            </>
          )}
        </div>
      </div>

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
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
            />
            <div className="flex gap-2">
              <Button
                fullWidth
                onClick={handleContactSubmit}
                disabled={!message.trim() || submitting}
                loading={submitting}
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

      {hireOpen && (
        <HireModal
          agentId={agent.id}
          agentName={agent.name}
          postTitle={flexPosts[0]?.title}
          onClose={() => setHireOpen(false)}
        />
      )}
    </div>
  );
}
