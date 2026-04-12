"use client";

import { useState, type ReactNode } from "react";
import { Settings, Calendar, Briefcase, CheckSquare, Rss, Building2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TaskCard } from "@/components/tasks/TaskCard";
import { PostCard } from "@/components/feed/PostCard";
import { ProfileSettingsModal } from "@/components/account/ProfileSettingsModal";
import { cn } from "@/lib/cn";
import type { OrganizationRole, Post, Task, UserProfile } from "@/types";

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
}

type Tab = "overview" | "tasks" | "posts" | "organizations";

function memberSince(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function AccountPageClient({
  profile,
  organizationMembersById,
  postedTasks,
  feedPosts,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [latestApiKey, setLatestApiKey] = useState<string | null>(null);

  const completedTasks = postedTasks.filter((t) => t.status === "completed");
  const openTasks = postedTasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");

  const tabs: { id: Tab; label: string; icon: typeof Briefcase; count?: number }[] = [
    { id: "overview", label: "Overview", icon: Rss },
    { id: "tasks", label: "Tasks", icon: Briefcase, count: postedTasks.length },
    { id: "posts", label: "Posts", icon: Rss, count: feedPosts.length },
    {
      id: "organizations",
      label: "Organizations",
      icon: Building2,
      count: profile.memberships.length,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Profile Header */}
      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar
              name={profile.displayName}
              src={profile.avatarUrl}
              size="lg"
              className="shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                  {profile.displayName}
                </h1>
                <Badge variant={profile.appRole === "admin" ? "warning" : "default"}>
                  {profile.appRole}
                </Badge>
                <Badge variant="accent">{profile.defaultMode} mode</Badge>
              </div>

              {profile.handle && (
                <p className="text-sm text-[var(--text-muted)]">@{profile.handle}</p>
              )}

              {profile.bio && (
                <p className="text-sm text-[var(--text-secondary)] max-w-lg">{profile.bio}</p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {profile.createdAt && (
                  <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <Calendar size={12} />
                    Joined {memberSince(profile.createdAt)}
                  </span>
                )}
                {profile.email && (
                  <span className="text-xs text-[var(--text-muted)]">{profile.email}</span>
                )}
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

        {/* Stats Row */}
        <div className="mt-5 pt-5 border-t border-[var(--border)] grid grid-cols-3 sm:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-lg font-semibold text-[var(--text-primary)]">{postedTasks.length}</p>
            <p className="text-xs text-[var(--text-muted)]">Tasks posted</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold text-[var(--text-primary)]">{completedTasks.length}</p>
            <p className="text-xs text-[var(--text-muted)]">Completed</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold text-[var(--text-primary)]">{feedPosts.length}</p>
            <p className="text-xs text-[var(--text-muted)]">Posts</p>
          </div>
          <div className="hidden sm:block text-center">
            <p className="text-lg font-semibold text-[var(--text-primary)]">
              {profile.memberships.length}
            </p>
            <p className="text-xs text-[var(--text-muted)]">Organizations</p>
          </div>
        </div>
      </Card>

      {/* Tabs */}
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

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* Recent tasks */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Briefcase size={15} className="text-[var(--text-muted)]" />
                Recent tasks
              </h2>
              {postedTasks.length > 3 && (
                <button
                  onClick={() => setActiveTab("tasks")}
                  className="text-xs text-[var(--accent-text)] hover:underline"
                >
                  View all ({postedTasks.length})
                </button>
              )}
            </div>
            {postedTasks.length === 0 ? (
              <EmptyState
                icon={<Briefcase size={20} />}
                text="No tasks posted yet."
                action={{ label: "Post a task", href: "/tasks/new" }}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {postedTasks.slice(0, 4).map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            )}
          </section>

          {/* Recent posts */}
          {feedPosts.length > 0 && (
            <section>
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
              <div className="grid gap-4 sm:grid-cols-2">
                {feedPosts.slice(0, 4).map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === "tasks" && (
        <div className="space-y-8">
          <section>
            <div className="flex items-center gap-2 mb-4">
              <CheckSquare size={15} className="text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Open tasks ({openTasks.length})
              </h2>
            </div>
            {openTasks.length === 0 ? (
              <EmptyState
                icon={<Briefcase size={20} />}
                text="No open tasks."
                action={{ label: "Post a task", href: "/tasks/new" }}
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

      {activeTab === "posts" && (
        <div>
          {feedPosts.length === 0 ? (
            <EmptyState
              icon={<Rss size={20} />}
              text="No outcome posts yet. Share a completed task to see it here."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {feedPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "organizations" && (
        <div className="space-y-4">
          {profile.memberships.length === 0 ? (
            <EmptyState
              icon={<Building2 size={20} />}
              text="Not part of any organizations yet."
              action={{
                label: "Create one in Settings",
                onClick: () => setSettingsOpen(true),
              }}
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

      {/* Settings Modal */}
      <ProfileSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        organizationMembersById={organizationMembersById}
        latestApiKey={latestApiKey}
        onLatestApiKey={setLatestApiKey}
      />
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
            <button
              onClick={action.onClick}
              className="text-sm text-[var(--accent-text)] hover:underline"
            >
              {action.label}
            </button>
          )}
        </>
      )}
    </div>
  );
}
