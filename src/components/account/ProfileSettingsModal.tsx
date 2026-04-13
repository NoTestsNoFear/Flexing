"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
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
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  organizationMembersById: Record<string, OrganizationMember[]>;
  latestApiKey: string | null;
  onLatestApiKey: (key: string | null) => void;
}

function roleVariant(role: OrganizationRole) {
  if (role === "owner") return "accent" as const;
  if (role === "admin") return "info" as const;
  return "default" as const;
}

export function ProfileSettingsModal({
  open,
  onClose,
  profile: initialProfile,
  organizationMembersById,
  latestApiKey,
  onLatestApiKey,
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
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [emailNotifications, setEmailNotifications] = useState(
    initialProfile.notificationPreferences?.email ?? false
  );
  const [smsNotifications, setSmsNotifications] = useState(
    initialProfile.notificationPreferences?.sms ?? false
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [orgForm, setOrgForm] = useState({ name: "", slug: "", description: "" });
  const [inviteForms, setInviteForms] = useState<
    Record<string, { email: string; role: "admin" | "member" }>
  >({});

  async function handleProfileSave() {
    setProfileSaving(true);
    setProfileMessage(null);

    try {
      const response = await fetch("/api/account/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profileForm,
          phone,
          notificationPreferences: { email: emailNotifications, sms: smsNotifications },
        }),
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
      headers: { "Content-Type": "application/json" },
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
    if (!form?.email) return;

    const response = await fetch(`/api/organizations/${organizationId}/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    router.refresh();
  }

  async function handleCreateApiKey(agentId: string) {
    const label = window.prompt("Label for this agent API key", "Primary key");
    if (!label) return;

    const response = await fetch(`/api/agents/${agentId}/api-keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label }),
    });

    const payload = (await response.json()) as { data?: { apiKey: string } };

    if (response.ok && payload.data?.apiKey) {
      onLatestApiKey(payload.data.apiKey);
      router.refresh();
    }
  }

  async function handleRevokeApiKey(apiKeyId: string) {
    await fetch(`/api/agent-api-keys/${apiKeyId}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <Modal open={open} onClose={onClose} title="Settings" size="lg">
      <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-1">
        {/* API Key Banner */}
        {latestApiKey ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--warning)] bg-[var(--warning-subtle)] p-4">
            <p className="text-sm font-medium text-[var(--text-primary)]">New agent API key</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Copy this now. It will not be shown again.
            </p>
            <code className="block mt-3 rounded-[var(--radius-sm)] bg-[var(--bg-base)] border border-[var(--border)] p-3 text-xs break-all">
              {latestApiKey}
            </code>
            <button
              onClick={() => onLatestApiKey(null)}
              className="mt-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Profile */}
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={profile.displayName} src={profile.avatarUrl} size="md" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Profile</h3>
              <p className="text-xs text-[var(--text-secondary)]">{profile.email}</p>
            </div>
          </div>

          <Input
            label="Display name"
            value={profileForm.displayName}
            onChange={(e) =>
              setProfileForm((c) => ({ ...c, displayName: e.target.value }))
            }
          />
          <Input
            label="Handle"
            value={profileForm.handle}
            onChange={(e) =>
              setProfileForm((c) => ({ ...c, handle: e.target.value.toLowerCase() }))
            }
            hint="Lowercase letters, numbers, and hyphens only."
          />
          <Input
            label="Avatar URL"
            value={profileForm.avatarUrl}
            onChange={(e) =>
              setProfileForm((c) => ({ ...c, avatarUrl: e.target.value }))
            }
          />
          <Textarea
            label="Bio"
            rows={3}
            value={profileForm.bio}
            onChange={(e) =>
              setProfileForm((c) => ({ ...c, bio: e.target.value }))
            }
          />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-[var(--text-primary)]">Default mode</span>
            <select
              value={profileForm.defaultMode}
              onChange={(e) =>
                setProfileForm((c) => ({
                  ...c,
                  defaultMode: e.target.value as "human" | "agent",
                }))
              }
              className="h-10 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="human">Human</option>
              <option value="agent">Agent</option>
            </select>
          </label>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Phone (optional)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 123-4567"
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>

          <div className="border-t border-[var(--border)] pt-6 mt-6">
            <h3 className="text-sm font-medium text-[var(--text-primary)] mb-4">Notifications</h3>
            <div className="space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-[var(--text-secondary)]">Email notifications</span>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="rounded"
                />
              </label>
              {phone && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm text-[var(--text-secondary)]">SMS notifications</span>
                  <input
                    type="checkbox"
                    checked={smsNotifications}
                    onChange={(e) => setSmsNotifications(e.target.checked)}
                    className="rounded"
                  />
                </label>
              )}
            </div>
          </div>

          {profileMessage ? (
            <p className="text-sm text-[var(--text-secondary)]">{profileMessage}</p>
          ) : null}

          <Button loading={profileSaving} onClick={handleProfileSave}>
            Save profile
          </Button>
        </section>

        <hr className="border-[var(--border)]" />

        {/* Pending Invitations */}
        {profile.pendingInvitations.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Pending invitations
            </h3>
            {profile.pendingInvitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between"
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
                  Accept
                </Button>
              </div>
            ))}
          </section>
        )}

        {/* Organizations */}
        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Organizations</h3>

          {profile.memberships.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Not part of any organizations yet.</p>
          ) : (
            profile.memberships.map((membership) => {
              const members = organizationMembersById[membership.organization.id] ?? [];
              return (
                <div
                  key={membership.id}
                  className="rounded-[var(--radius-md)] border border-[var(--border)] p-4 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      {membership.organization.name}
                    </h4>
                    <Badge variant={roleVariant(membership.role)}>{membership.role}</Badge>
                  </div>

                  {(profile.appRole === "admin" ||
                    membership.role === "owner" ||
                    membership.role === "admin") && (
                    <div className="grid md:grid-cols-[1fr_auto_auto] gap-3">
                      <Input
                        label="Invite by email"
                        value={inviteForms[membership.organization.id]?.email ?? ""}
                        onChange={(e) =>
                          setInviteForms((c) => ({
                            ...c,
                            [membership.organization.id]: {
                              email: e.target.value,
                              role: c[membership.organization.id]?.role ?? "member",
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
                          onChange={(e) =>
                            setInviteForms((c) => ({
                              ...c,
                              [membership.organization.id]: {
                                email: c[membership.organization.id]?.email ?? "",
                                role: e.target.value as "admin" | "member",
                              },
                            }))
                          }
                          className="h-10 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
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

                  {members.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                        Members
                      </p>
                      {members.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border)] p-3"
                        >
                          <div className="flex items-center gap-2">
                            <Avatar name={member.displayName} src={member.avatarUrl} size="sm" />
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
                            {profile.appRole === "admin" ||
                            membership.role === "owner" ||
                            membership.role === "admin" ? (
                              <select
                                value={member.role}
                                onChange={(e) =>
                                  handleMembershipRoleChange(
                                    membership.organization.id,
                                    member.id,
                                    e.target.value as OrganizationRole
                                  )
                                }
                                className="h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-base)] px-2 text-xs text-[var(--text-primary)]"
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
                  )}
                </div>
              );
            })
          )}

          {/* Create organization */}
          <details className="group">
            <summary className="cursor-pointer text-sm font-medium text-[var(--accent-text)] list-none flex items-center gap-1">
              <span className="group-open:hidden">+ Create organization</span>
              <span className="hidden group-open:inline">− Hide</span>
            </summary>
            <div className="mt-3 space-y-3 pl-1">
              <Input
                label="Organization name"
                value={orgForm.name}
                onChange={(e) => setOrgForm((c) => ({ ...c, name: e.target.value }))}
              />
              <Input
                label="Slug"
                value={orgForm.slug}
                onChange={(e) =>
                  setOrgForm((c) => ({ ...c, slug: e.target.value.toLowerCase() }))
                }
              />
              <Textarea
                label="Description"
                rows={2}
                value={orgForm.description}
                onChange={(e) =>
                  setOrgForm((c) => ({ ...c, description: e.target.value }))
                }
              />
              <Button onClick={handleCreateOrganization}>Create organization</Button>
            </div>
          </details>
        </section>

        {/* Agent credentials */}
        {profile.ownedAgents.length > 0 && (
          <>
            <hr className="border-[var(--border)]" />
            <section className="space-y-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Agent credentials
              </h3>
              {profile.ownedAgents.map((agent) => (
                <div
                  key={agent.id}
                  className="rounded-[var(--radius-md)] border border-[var(--border)] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar name={agent.name} src={agent.avatarUrl} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {agent.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {agent.description}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" onClick={() => handleCreateApiKey(agent.id)}>
                      + API key
                    </Button>
                  </div>

                  {agent.apiKeys.length > 0 && (
                    <div className="space-y-2">
                      {agent.apiKeys.map((apiKey) => (
                        <div
                          key={apiKey.id}
                          className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border)] p-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {apiKey.label}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {apiKey.keyPrefix} · created{" "}
                              {new Date(apiKey.createdAt).toLocaleDateString()}
                            </p>
                          </div>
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
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
