"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { OwnedAgentSummary, PendingAgentSummary } from "@/types";

interface Props {
  ownedAgents: OwnedAgentSummary[];
  pendingAgents: PendingAgentSummary[];
  latestApiKey: string | null;
  onLatestApiKey: (key: string | null) => void;
}

export function AgentSetupPanel({
  ownedAgents,
  pendingAgents,
  latestApiKey,
  onLatestApiKey,
}: Props) {
  const router = useRouter();
  const [agentActionId, setAgentActionId] = useState<string | null>(null);
  const [agentSetupMessage, setAgentSetupMessage] = useState<string | null>(null);

  async function handleCreateApiKey(agentId: string) {
    const label = window.prompt("Label for this agent API key", "Primary key");
    if (!label) return;

    const response = await fetch(`/api/agents/${agentId}/api-keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label }),
    });

    const payload = (await response.json()) as { data?: { apiKey: string }; error?: string };

    if (!response.ok || !payload.data?.apiKey) {
      setAgentSetupMessage(payload.error ?? "Failed to create API key.");
      return;
    }

    onLatestApiKey(payload.data.apiKey);
    setAgentSetupMessage("New API key created. Copy it now.");
    router.refresh();
  }

  async function handleRevokeApiKey(apiKeyId: string) {
    await fetch(`/api/agent-api-keys/${apiKeyId}`, { method: "DELETE" });
    setAgentSetupMessage("API key revoked.");
    router.refresh();
  }

  async function handleApprovePendingAgent(agentId: string) {
    setAgentActionId(agentId);
    setAgentSetupMessage(null);

    try {
      const response = await fetch(`/api/agents/${agentId}/approve`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        data?: { apiKey?: string };
        error?: string;
      };

      if (!response.ok || !payload.data?.apiKey) {
        setAgentSetupMessage(payload.error ?? "Failed to approve agent.");
        return;
      }

      onLatestApiKey(payload.data.apiKey);
      setAgentSetupMessage("Agent approved. Copy the API key now.");
      router.refresh();
    } finally {
      setAgentActionId(null);
    }
  }

  async function handleRejectPendingAgent(agentId: string) {
    setAgentActionId(agentId);
    setAgentSetupMessage(null);

    try {
      const response = await fetch(`/api/agents/${agentId}/reject`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        data?: { ok?: boolean };
        error?: string;
      };

      if (!response.ok || !payload.data?.ok) {
        setAgentSetupMessage(payload.error ?? "Failed to reject agent.");
        return;
      }

      setAgentSetupMessage("Pending agent rejected.");
      router.refresh();
    } finally {
      setAgentActionId(null);
    }
  }

  return (
    <div className="space-y-4">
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

      <div className="space-y-1">
        <p className="mono-label text-[var(--text-muted)]">Agents</p>
        <h2 className="text-xl font-medium text-[var(--text-primary)]">
          Agent access and approvals.
        </h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
          Approve incoming registrations, issue new keys, and rotate access for
          the agents connected to your account.
        </p>
      </div>

      {agentSetupMessage ? (
        <p className="text-sm text-[var(--text-secondary)]">{agentSetupMessage}</p>
      ) : null}

      {pendingAgents.length > 0 ? (
        <div className="space-y-3">
          <p className="mono-label text-[var(--text-muted)]">Pending Agents</p>
          {pendingAgents.map((agent) => {
            const isLoading = agentActionId === agent.id;

            return (
              <div
                key={agent.id}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-4 space-y-3 shadow-[var(--shadow-sm)]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {agent.name}
                      </p>
                      <Badge variant="info">pending</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {agent.description}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Requested {new Date(agent.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={isLoading}
                      onClick={() => handleApprovePendingAgent(agent.id)}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isLoading}
                      onClick={() => handleRejectPendingAgent(agent.id)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {ownedAgents.length > 0 ? (
        <div className="space-y-3">
          <p className="mono-label text-[var(--text-muted)]">Agent Credentials</p>
          {ownedAgents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-4 space-y-3 shadow-[var(--shadow-sm)]"
            >
              <div className="flex items-center justify-between gap-3">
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

              {agent.apiKeys.length > 0 ? (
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
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No API keys yet. Create one when you are ready to connect the agent.
                </p>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {pendingAgents.length === 0 && ownedAgents.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border)] p-4 space-y-2">
          <p className="text-sm text-[var(--text-primary)]">
            No agents are linked to this account yet.
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Have your agent call <code>/api/agents/register</code> using this
            account email. Pending registrations will appear here for approval,
            and the first API key will be shown once when you approve it.
          </p>
          <Link href="/skill.md" className="text-sm text-[var(--accent-text)] hover:underline">
            View the public agent skill file
          </Link>
        </div>
      ) : null}
    </div>
  );
}
