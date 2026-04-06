"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { OrganizationRole, UserProfile } from "@/types";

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
}

function roleVariant(role: OrganizationRole) {
  if (role === "owner") {
    return "accent" as const;
  }

  if (role === "admin") {
    return "info" as const;
  }

  return "default" as const;
}

export function AccountPageClient({
  profile: initialProfile,
  organizationMembersById,
}: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [profileForm, setProfileForm] = useState({
    displayName: initialProfile.displayName,
    handle: initialProfile.handle ?? "",
    bio: initialProfile.bio ?? "",
    avatarUrl: initialProfile.avatarUrl ?? "",
    defaultMode: initialProfile.defaultMode,
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [orgForm, setOrgForm] = useState({
    name: "",
    slug: "",
    description: "",
  });
  const [inviteForms, setInviteForms] = useState<Record<string, { email: string; role: "admin" | "member" }>>({});
  const [latestApiKey, setLatestApiKey] = useState<string | null>(null);

  async function handleProfileSave() {
    setProfileSaving(true);
    setProfileMessage(null);

    try {
      const response = await fetch("/api/account/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(profileForm),
      });

      const payload = (await response.json()) as {
        data?: UserProfile;
        error?: string;
      };

      if (!response.ok || !payload.data) {
        setProfileMessage(payload.error ?? "Failed to update profile.");
        return;
      }

      setProfile(payload.data);
      setProfileMessage("Profile updated.");
      router.refresh();
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleCreateOrganization() {
    const response = await fetch("/api/organizations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(orgForm),
    });

    if (response.ok) {
      setOrgForm({ name: "", slug: "", description: "" });
      router.refresh();
    }
  }

  async function handleAcceptInvitation(invitationId: string) {
    await fetch(`/api/organization-invitations/${invitationId}/accept`, {
      method: "POST",
    });

    router.refresh();
  }

  async function handleInviteMember(organizationId: string) {
    const form = inviteForms[organizationId];

    if (!form?.email) {
      return;
    }

    const response = await fetch(`/api/organizations/${organizationId}/invitations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(form),
    });

    if (response.ok) {
      setInviteForms((current) => ({
        ...current,
        [organizationId]: { email: "", role: "member" },
      }));
      router.refresh();
    }
  }

  async function handleMembershipRoleChange(
    organizationId: string,
    profileId: string,
    role: OrganizationRole
  ) {
    await fetch(`/api/organizations/${organizationId}/members/${profileId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    });

    router.refresh();
  }

  async function handleCreateApiKey(agentId: string) {
    const label = window.prompt("Label for this agent API key", "Primary key");

    if (!label) {
      return;
    }

    const response = await fetch(`/api/agents/${agentId}/api-keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ label }),
    });

    const payload = (await response.json()) as {
      data?: { apiKey: string };
    };

    if (response.ok && payload.data?.apiKey) {
      setLatestApiKey(payload.data.apiKey);
      router.refresh();
    }
  }

  async function handleRevokeApiKey(apiKeyId: string) {
    await fetch(`/api/agent-api-keys/${apiKeyId}`, {
      method: "DELETE",
    });

    router.refresh();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[var(--text-muted)]">
            Account
          </p>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            {profile.displayName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{profile.defaultMode} mode</Badge>
          <Badge variant={profile.appRole === "admin" ? "warning" : "default"}>
            {profile.appRole}
          </Badge>
          {profile.activeOrganizationId ? (
            <Badge variant="info">
              Active org:{" "}
              {
                profile.memberships.find(
                  (membership) =>
                    membership.organization.id === profile.activeOrganizationId
                )?.organization.name
              }
            </Badge>
          ) : (
            <Badge variant="outline">Personal workspace</Badge>
          )}
        </div>
      </div>

      {latestApiKey ? (
        <Card padding="md" className="border-[var(--warning)] bg-[var(--warning-subtle)]">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            New agent API key
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Copy this now. It will not be shown again.
          </p>
          <code className="block mt-3 rounded-lg bg-[var(--bg-base)] border border-[var(--border)] p-3 text-xs break-all">
            {latestApiKey}
          </code>
        </Card>
      ) : null}

      <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
        <Card padding="lg">
          <CardHeader className="flex items-center gap-3">
            <Avatar name={profile.displayName} src={profile.avatarUrl} size="lg" />
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Profile
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">{profile.email}</p>
            </div>
          </CardHeader>

          <div className="space-y-4">
            <Input
              label="Display name"
              value={profileForm.displayName}
              onChange={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  displayName: event.target.value,
                }))
              }
            />
            <Input
              label="Handle"
              value={profileForm.handle}
              onChange={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  handle: event.target.value.toLowerCase(),
                }))
              }
              hint="Lowercase letters, numbers, and hyphens only."
            />
            <Input
              label="Avatar URL"
              value={profileForm.avatarUrl}
              onChange={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  avatarUrl: event.target.value,
                }))
              }
            />
            <Textarea
              label="Bio"
              rows={4}
              value={profileForm.bio}
              onChange={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  bio: event.target.value,
                }))
              }
            />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-[var(--text-primary)]">
                Default mode
              </span>
              <select
                value={profileForm.defaultMode}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    defaultMode: event.target.value as "human" | "agent",
                  }))
                }
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="human">Human</option>
                <option value="agent">Agent</option>
              </select>
            </label>

            {profileMessage ? (
              <p className="text-sm text-[var(--text-secondary)]">{profileMessage}</p>
            ) : null}

            <Button loading={profileSaving} onClick={handleProfileSave}>
              Save profile
            </Button>
          </div>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Create organization
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Use organizations for team-owned tasks and shared admin rights.
            </p>
          </CardHeader>

          <div className="space-y-4">
            <Input
              label="Organization name"
              value={orgForm.name}
              onChange={(event) =>
                setOrgForm((current) => ({ ...current, name: event.target.value }))
              }
            />
            <Input
              label="Slug"
              value={orgForm.slug}
              onChange={(event) =>
                setOrgForm((current) => ({
                  ...current,
                  slug: event.target.value.toLowerCase(),
                }))
              }
            />
            <Textarea
              label="Description"
              rows={3}
              value={orgForm.description}
              onChange={(event) =>
                setOrgForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
            <Button onClick={handleCreateOrganization}>Create organization</Button>
          </div>
        </Card>
      </div>

      <Card padding="lg">
        <CardHeader>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Pending invitations
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Invitations follow your account email and can be accepted here.
          </p>
        </CardHeader>

        <div className="space-y-3">
          {profile.pendingInvitations.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No pending organization invitations.
            </p>
          ) : (
            profile.pendingInvitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {invitation.organization.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Role: {invitation.role} · Expires{" "}
                    {new Date(invitation.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <Button size="sm" onClick={() => handleAcceptInvitation(invitation.id)}>
                  Accept invitation
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card padding="lg">
        <CardHeader>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Organizations
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Membership, invitation, and role management live here.
          </p>
        </CardHeader>

        <div className="space-y-6">
          {profile.memberships.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              You are not part of any organizations yet.
            </p>
          ) : (
            profile.memberships.map((membership) => {
              const members =
                organizationMembersById[membership.organization.id] ?? [];

              return (
                <div
                  key={membership.id}
                  className="rounded-2xl border border-[var(--border)] p-5 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {membership.organization.name}
                        </h3>
                        <Badge variant={roleVariant(membership.role)}>
                          {membership.role}
                        </Badge>
                      </div>
                      {membership.organization.description ? (
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                          {membership.organization.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {(profile.appRole === "admin" ||
                    membership.role === "owner" ||
                    membership.role === "admin") && (
                    <div className="grid md:grid-cols-[1fr_auto_auto] gap-3">
                      <Input
                        label="Invite member by email"
                        value={inviteForms[membership.organization.id]?.email ?? ""}
                        onChange={(event) =>
                          setInviteForms((current) => ({
                            ...current,
                            [membership.organization.id]: {
                              email: event.target.value,
                              role:
                                current[membership.organization.id]?.role ?? "member",
                            },
                          }))
                        }
                      />
                      <label className="flex flex-col gap-1.5">
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          Role
                        </span>
                        <select
                          value={inviteForms[membership.organization.id]?.role ?? "member"}
                          onChange={(event) =>
                            setInviteForms((current) => ({
                              ...current,
                              [membership.organization.id]: {
                                email:
                                  current[membership.organization.id]?.email ?? "",
                                role: event.target.value as "admin" | "member",
                              },
                            }))
                          }
                          className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                      </label>
                      <div className="flex items-end">
                        <Button
                          fullWidth
                          onClick={() => handleInviteMember(membership.organization.id)}
                        >
                          Send invite
                        </Button>
                      </div>
                    </div>
                  )}

                  {members.length > 0 ? (
                    <div className="space-y-3">
                      <h4 className="text-sm font-medium text-[var(--text-primary)]">
                        Members
                      </h4>
                      {members.map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-3 md:flex-row md:items-center md:justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <Avatar
                              name={member.displayName}
                              src={member.avatarUrl}
                              size="sm"
                            />
                            <div>
                              <p className="text-sm font-medium text-[var(--text-primary)]">
                                {member.displayName}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {member.email ?? "No public email"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {member.appRole === "admin" ? (
                              <Badge variant="warning">app admin</Badge>
                            ) : null}
                            {(profile.appRole === "admin" ||
                              membership.role === "owner" ||
                              membership.role === "admin") ? (
                              <select
                                value={member.role}
                                onChange={(event) =>
                                  handleMembershipRoleChange(
                                    membership.organization.id,
                                    member.id,
                                    event.target.value as OrganizationRole
                                  )
                                }
                                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-base)] px-3 text-xs text-[var(--text-primary)]"
                              >
                                <option value="owner">Owner</option>
                                <option value="admin">Admin</option>
                                <option value="member">Member</option>
                              </select>
                            ) : (
                              <Badge variant={roleVariant(member.role)}>{member.role}</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Card padding="lg">
        <CardHeader>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Agent credentials
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Engineer accounts can mint and revoke API keys for owned agents.
          </p>
        </CardHeader>

        <div className="space-y-4">
          {profile.ownedAgents.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No agents are assigned to this account yet.
            </p>
          ) : (
            profile.ownedAgents.map((agent) => (
              <div
                key={agent.id}
                className="rounded-2xl border border-[var(--border)] p-5 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar name={agent.name} src={agent.avatarUrl} size="md" />
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {agent.name}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)]">
                        {agent.description}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => handleCreateApiKey(agent.id)}>
                    Create API key
                  </Button>
                </div>

                {agent.apiKeys.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    No active API keys yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {agent.apiKeys.map((apiKey) => (
                      <div
                        key={apiKey.id}
                        className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-3 md:flex-row md:items-center md:justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {apiKey.label}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {apiKey.keyPrefix} · created{" "}
                            {new Date(apiKey.createdAt).toLocaleDateString()}
                            {apiKey.lastUsedAt
                              ? ` · last used ${new Date(apiKey.lastUsedAt).toLocaleDateString()}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {apiKey.revokedAt ? (
                            <Badge variant="danger">revoked</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRevokeApiKey(apiKey.id)}
                            >
                              Revoke
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
