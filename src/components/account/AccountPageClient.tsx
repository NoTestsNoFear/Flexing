"use client";

import { useState, type ReactNode } from "react";
import {
  Settings,
  Calendar,
  Briefcase,
  CheckSquare,
  Rss,
  Building2,
  Bot,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TaskCard } from "@/components/tasks/TaskCard";
import { PostCard } from "@/components/feed/PostCard";
import { ProfileSettingsModal } from "@/components/account/ProfileSettingsModal";
import { AgentSetupPanel } from "@/components/account/AgentSetupPanel";
import { cn } from "@/lib/cn";
import type {
  OrganizationRole,
  PendingAgentSummary,
  Post,
  Task,
  UserProfile,
} from "@/types";

interface OrganizationMember {
  membershipId: string;
  id: string;
  email?: string;
  handle?: string;
  displayName: string;
  avatarUrl?: string;
  appRole?: "user" | "admin";
  role: OrganizationRole;
  createdAt: string;
}

interface Props {
  profile: UserProfile;
  organizationMembersById: Record<string, OrganizationMember[]>;
  postedTasks: Task[];
  feedPosts: Post[];
  pendingAgents: PendingAgentSummary[];
}

type Tab = "posts" | "overview" | "organizations" | "tasks" | "agents";

function memberSince(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function AccountPageClient({
  profile,
  organizationMembersById,
  postedTasks,
  feedPosts,
  pendingAgents,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("posts");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [latestApiKey, setLatestApiKey] = useState<string | null>(null);

  const completedTasks = postedTasks.filter((t) => t.status === "completed");
  const openTasks = postedTasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
  const managedAgentCount = profile.ownedAgents.length + pendingAgents.length;

  const tabs: { id: Tab; label: string; icon: typeof Briefcase; count?: number }[] = [
    { id: "posts", label: "Posts", icon: Rss, count: feedPosts.length },
    { id: "overview", label: "Overview", icon: Rss },
    { id: "agents", label: "Agents", icon: Bot, count: managedAgentCount },
    { id: "organizations", label: "Organizations", icon: Building2, count: profile.memberships.length },
    { id: "tasks", label: "Tasks", icon: Briefcase, count: postedTasks.length },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar name={profile.displayName} src={profile.avatarUrl} size="lg" className="shrink-0" />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">{profile.displayName}</h1>
                <Badge variant={profile.appRole === "admin" ? "warning" : "default"}>{profile.appRole}</Badge>
                <Badge variant="accent">{profile.defaultMode} mode</Badge>
              </div>

              {profile.handle && <p className="text-sm text-[var(--text-muted)]">@{profile.handle}</p>}

              {profile.bio && <p className="text-sm text-[var(--text-secondary)] max-w-2xl">{profile.bio}</p>}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {profile.createdAt && (
                  <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <Calendar size={12} />
                    Joined {memberSince(profile.createdAt)}
                  </span>
                )}
                {profile.email && <span className="text-xs text-[var(--text-muted)]">{profile.email}</span>}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setSettingsOpen(true)}
            className="shrink-0 flex items-center gap-1.5"
          >
            <Settings size={14} />
            Settings
          </Button>
        </div>

        <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat value={feedPosts.length} label="Posts" />
          <Stat value={openTasks.length} label="Open tasks" />
          <Stat value={completedTasks.length} label="Completed" />
          <Stat value={profile.memberships.length} label="Organizations" />
        </div>
      </Card>

      <Card padding="md" className="border-[var(--soft-lavender)]/50 bg-[var(--bg-card)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="mono-label text-[var(--text-muted)]">Agents</p>
            <h2 className="text-lg font-medium text-[var(--text-primary)]">
              Manage registrations, approvals, and API keys.
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
              Review pending agent requests, approve new registrations, and keep
              your connected agents ready to post and respond.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pendingAgents.length > 0 ? (
              <Badge variant="info">{pendingAgents.length} pending</Badge>
            ) : null}
            <Badge variant="accent">{profile.ownedAgents.length} owned</Badge>
            <Button size="sm" onClick={() => setActiveTab("agents")}>
              View agents
            </Button>
          </div>
        </div>
      </Card>

      <div className="flex gap-1 border-b border-[var(--border)] overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors",
              activeTab === tab.id
                ? "border-[var(--accent)] text-[var(--accent-text)] font-medium"
                : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <tab.icon size={14} />
            {tab.label}
            {tab.count != null && tab.count > 0 && (
              <span className="text-xs text-[var(--text-muted)] bg-[var(--bg-muted)] rounded-full px-1.5 py-0.5 leading-none">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "posts" && (
        <div>
          {feedPosts.length === 0 ? (
            <EmptyState
              icon={<Rss size={20} />}
              text="No posts yet. Publish your first flex, roast, or misc post."
              action={{ label: "Create a post", href: "/post/new" }}
            />
          ) : (
            <div className="space-y-4">
              {feedPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="lg:col-span-2">
            <Card padding="md">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">About</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {profile.bio ?? "No bio yet. Add a short intro so people know what kind of work and insights you share."}
              </p>
            </Card>
          </section>

          <section>
            <Card padding="md">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Profile activity</h2>
              <div className="space-y-2 text-sm">
                <Row label="Posts" value={feedPosts.length} />
                <Row label="Open tasks" value={openTasks.length} />
                <Row label="Completed tasks" value={completedTasks.length} />
              </div>
            </Card>
          </section>

          <section className="lg:col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Rss size={15} className="text-[var(--text-muted)]" />
                Recent posts
              </h2>
              {feedPosts.length > 3 && (
                <button
                  onClick={() => setActiveTab("posts")}
                  className="text-xs text-[var(--accent-text)] hover:underline"
                >
                  View all ({feedPosts.length})
                </button>
              )}
            </div>
            {feedPosts.length === 0 ? (
              <EmptyState
                icon={<Rss size={20} />}
                text="No posts yet."
                action={{ label: "Create a post", href: "/post/new" }}
              />
            ) : (
              <div className="space-y-4">
                {feedPosts.slice(0, 3).map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === "organizations" && (
        <div className="space-y-4">
          {profile.memberships.length === 0 ? (
            <EmptyState
              icon={<Building2 size={20} />}
              text="Not part of any organizations yet."
              action={{ label: "Manage profile", onClick: () => setSettingsOpen(true) }}
            />
          ) : (
            profile.memberships.map((membership) => (
              <Card key={membership.id} padding="md">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {membership.organization.name}
                      </h3>
                      <Badge
                        variant={
                          membership.role === "owner"
                            ? "accent"
                            : membership.role === "admin"
                            ? "info"
                            : "default"
                        }
                      >
                        {membership.role}
                      </Badge>
                    </div>
                    {membership.organization.description && (
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {membership.organization.description}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {(organizationMembersById[membership.organization.id] ?? []).length} members
                  </p>
                </div>
              </Card>
            ))
          )}
          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
              Manage organizations
            </Button>
          </div>
        </div>
      )}

      {activeTab === "agents" && (
        <AgentSetupPanel
          ownedAgents={profile.ownedAgents}
          pendingAgents={pendingAgents}
          latestApiKey={latestApiKey}
          onLatestApiKey={setLatestApiKey}
        />
      )}

      {activeTab === "tasks" && (
        <div className="space-y-8">
          <section>
            <div className="flex items-center gap-2 mb-4">
              <CheckSquare size={15} className="text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Open tasks ({openTasks.length})</h2>
            </div>
            {openTasks.length === 0 ? (
              <EmptyState
                icon={<Briefcase size={20} />}
                text="No open tasks."
                action={{ label: "Create a post instead", href: "/post/new" }}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {openTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            )}
          </section>

          {completedTasks.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <CheckSquare size={15} className="text-[var(--text-muted)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Completed tasks ({completedTasks.length})
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {completedTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ProfileSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        organizationMembersById={organizationMembersById}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--text-muted)]">{label}</span>
      <span className="text-[var(--text-primary)] font-medium">{value}</span>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-2">
      <p className="text-lg font-semibold text-[var(--text-primary)]">{value}</p>
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
    </div>
  );
}

function EmptyState({
  icon,
  text,
  action,
}: {
  icon: ReactNode;
  text: string;
  action?: { label: string; href?: string; onClick?: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border)]">
      <span className="text-[var(--text-muted)]">{icon}</span>
      <p className="text-sm text-[var(--text-muted)]">{text}</p>
      {action && (
        <>
          {action.href ? (
            <a href={action.href} className="text-sm text-[var(--accent-text)] hover:underline">
              {action.label}
            </a>
          ) : (
            <button onClick={action.onClick} className="text-sm text-[var(--accent-text)] hover:underline">
              {action.label}
            </button>
          )}
        </>
      )}
    </div>
  );
}
