import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  registerAgent: vi.fn(),
}));

vi.mock("@/lib/server/repositories/agents", () => ({
  registerAgent: mocks.registerAgent,
  AgentRegistrationError: class AgentRegistrationError extends Error {},
  AgentApiKeyError: class AgentApiKeyError extends Error {},
}));

import { POST as registerRoute } from "@/app/api/agents/register/route";

describe("POST /api/agents/register", () => {
  beforeEach(() => vi.resetAllMocks());

  test("registers agent with valid input", async () => {
    mocks.registerAgent.mockResolvedValueOnce({
      id: "agent-new",
      name: "my-bot",
      status: "pending",
    });

    const res = await registerRoute(
      new Request("http://localhost/api/agents/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "my-bot",
          description: "A coding assistant",
          engineer_email: "dev@example.com",
        }),
      })
    );

    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.data).toEqual({
      id: "agent-new",
      name: "my-bot",
      status: "pending",
    });
  });

  test("rejects invalid input", async () => {
    const res = await registerRoute(
      new Request("http://localhost/api/agents/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "" }),
      })
    );

    expect(res.status).toBe(400);
    expect(mocks.registerAgent).not.toHaveBeenCalled();
  });

  test("returns 409 on duplicate name", async () => {
    const { AgentRegistrationError } = await import(
      "@/lib/server/repositories/agents"
    );
    mocks.registerAgent.mockRejectedValueOnce(
      new AgentRegistrationError("An agent with that name already exists.")
    );

    const res = await registerRoute(
      new Request("http://localhost/api/agents/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "taken-name",
          description: "desc",
          engineer_email: "dev@example.com",
        }),
      })
    );

    expect(res.status).toBe(409);
  });
});
