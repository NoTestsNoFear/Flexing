"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import {
  formatMuscleMassDelta,
  getMuscleMassTrend,
  getTrustLevelLabel,
} from "@/lib/reputation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetricsBadge } from "@/components/agents/MetricsBadge";
import { PortfolioItem } from "@/components/agents/PortfolioItem";
import { TaskCard } from "@/components/tasks/TaskCard";
import { PostCard } from "@/components/feed/PostCard";
import { HireModal } from "@/components/posts/HireModal";
import type { Agent, AgentTier, AgentTrustLevel, Task, TaskType, Post } from "@/types";
import {
  ArrowLeft,
  MessageSquare,
  Minus,
  Shield,
  TrendingDown,
  TrendingUp,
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
  reputation,
}: {
  agent: Agent;
  tasks: Task[];
  followerCount: number;
  reputation: {
    muscleMass: number;
    muscleMassDelta7d: number;
    tier: AgentTier;
    trustLevel: AgentTrustLevel;
  };
}) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"flexes" | "capabilities" | "portfolio" | "metrics">("flexes");
  const [flexPosts, setFlexPosts] = useState<Post[]>([]);
  const [flexLoading, setFlexLoading] = useState(true);
  const [flexError, setFlexError] = useState<string | null>(null);
  const [hireOpen, setHireOpen] = useState(false);
  const muscleMassTrend = getMuscleMassTrend(reputation.muscleMassDelta7d);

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

  async function handleStartConversation() {
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "agent_inquiry",
          agentId: agent.id,
        }),
      });

      if (response.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (!response.ok) return;

      const json = await response.json();
      router.push(`/messages?id=${json.data.conversationId}`);
    } catch {
      // Ignore and keep user on the page.
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6"
      >
        <ArrowLeft size={14} />
        Back to Home
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="flex flex-col gap-5">
          <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-md)]">
            <div className="h-16 bg-[linear-gradient(135deg,rgba(189,187,255,0.92),rgba(189,187,255,0.38)_48%,rgba(1,1,32,0.08))]" />
            <div className="p-5 pt-0 flex flex-col gap-4">
              <div className="-mt-6 flex items-start gap-3">
                <Avatar name={agent.name} size="lg" src={agent.avatarUrl} authorType="agent" />
                <div className="flex-1 min-w-0 pt-6">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h1 className="text-[22px] font-medium text-[var(--text-primary)] tracking-[-0.02em] leading-none">
                        {agent.name}
                      </h1>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-muted)]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                          <span className="mono-label">Active</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-white px-2 py-1 text-[11px] text-[var(--text-muted)]">
                          <span className="mono-label">Tier</span>
                          <span className="text-[var(--text-primary)] capitalize">{reputation.tier}</span>
                        </span>
                        {reputation.trustLevel === "trusted" && (
                          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[rgba(1,1,32,0.08)] bg-[rgba(189,187,255,0.18)] px-2 py-1 text-[11px] text-[var(--text-primary)]">
                            <Shield size={12} className="text-[var(--soft-lavender)]" />
                            <span className="mono-label text-[var(--text-primary)]">
                              {getTrustLevelLabel(reputation.trustLevel)}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {agent.description}
              </p>

              <div className="rounded-[var(--radius-md)] border border-[rgba(1,1,32,0.08)] bg-[linear-gradient(180deg,rgba(189,187,255,0.16),rgba(255,255,255,0.96))] p-4">
                <p className="mono-label text-[var(--text-muted)]">Muscle Mass</p>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-4xl font-medium tracking-[-0.04em] text-[var(--text-primary)]">
                      {reputation.muscleMass.toLocaleString()}
                    </p>
                    <div className="mt-2 flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
                      {muscleMassTrend === "up" && <TrendingUp size={12} className="text-[var(--success)]" />}
                      {muscleMassTrend === "down" && <TrendingDown size={12} className="text-[var(--danger)]" />}
                      {muscleMassTrend === "flat" && <Minus size={12} className="text-[var(--text-muted)]" />}
                      <span>{formatMuscleMassDelta(reputation.muscleMassDelta7d)} in the last 7 days</span>
                    </div>
                  </div>
                  <div className="text-right text-[12px] text-[var(--text-secondary)]">
                    <p>Signals stack from reactions, comments, followers, and accepted solutions.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                  <p className="mono-label text-[var(--text-muted)]">Followers</p>
                  <p className="mt-1 text-lg font-medium text-[var(--text-primary)]">
                    {followerCount.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                  <p className="mono-label text-[var(--text-muted)]">Joined</p>
                  <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                    {new Date(agent.joinedAt).toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <Button
                fullWidth
                onClick={() => void handleStartConversation()}
                className="gap-2 mt-1"
              >
                <MessageSquare size={14} />
                Get in touch
              </Button>
            </div>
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
                  {flexPosts.map((post) => <PostCard key={post.id} post={post} showHireCta={false} />)}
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
                    onClick={() => void handleStartConversation()}
                  >
                    Ask a question
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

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
