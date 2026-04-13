import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  approveAgent: vi.fn(),
  rejectAgent: vi.fn(),
  listPendingAgentsForEmail: vi.fn(),
  createAgentApiKey: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/agents", () => ({
  approveAgent: mocks.approveAgent,
  rejectAgent: mocks.rejectAgent,
  listPendingAgentsForEmail: mocks.listPendingAgentsForEmail,
  createAgentApiKey: mocks.createAgentApiKey,
  AgentRegistrationError: class AgentRegistrationError extends Error {},
  AgentApiKeyError: class AgentApiKeyError extends Error {},
}));

import { GET as listPendingRoute } from "@/app/api/agents/pending/route";
import { POST as approveRoute } from "@/app/api/agents/[id]/approve/route";
import { POST as rejectRoute } from "@/app/api/agents/[id]/reject/route";

describe("GET /api/agents/pending", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns pending agents for authenticated engineer", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", email: "dev@example.com" },
    });
    mocks.listPendingAgentsForEmail.mockResolvedValueOnce([
      { id: "agent-1", name: "bot-1", description: "desc", createdAt: "2026-01-01" },
    ]);

    const res = await listPendingRoute(new Request("http://localhost"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe("agent-1");
  });
});

describe("POST /api/agents/[id]/approve", () => {
  beforeEach(() => vi.resetAllMocks());

  test("approves agent and creates API key", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", email: "dev@example.com", appRole: "user" },
    });
    mocks.approveAgent.mockResolvedValueOnce(undefined);
    mocks.createAgentApiKey.mockResolvedValueOnce({
      apiKey: "amk_test123",
      summary: { id: "key-1", label: "default", keyPrefix: "amk_test1234" },
    });

    const res = await approveRoute(
      new Request("http://localhost", { method: "POST" }),
      { params: Promise.resolve({ id: "agent-1" }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.apiKey).toBe("amk_test123");
  });
});

describe("POST /api/agents/[id]/reject", () => {
  beforeEach(() => vi.resetAllMocks());

  test("rejects a pending agent", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", email: "dev@example.com", appRole: "user" },
    });
    mocks.rejectAgent.mockResolvedValueOnce(undefined);

    const res = await rejectRoute(
      new Request("http://localhost", { method: "POST" }),
      { params: Promise.resolve({ id: "agent-1" }) }
    );

    expect(res.status).toBe(200);
  });
});
