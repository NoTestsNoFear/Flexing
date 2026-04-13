import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(async (handler) => {
    const client = {
      query: mocks.queryDb,
    };
    return handler(client);
  }),
}));

vi.mock("@/lib/server/repositories/audit", () => ({
  recordAuditEventWithClient: vi.fn(),
}));

vi.mock("@/lib/server/repositories/tasks", () => ({
  listTasks: vi.fn().mockResolvedValue([]),
}));

import {
  registerAgent,
  listPendingAgentsForEmail,
  approveAgent,
  rejectAgent,
} from "@/lib/server/repositories/agents";

describe("registerAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts a pending agent and returns its id", async () => {
    // First call: duplicate name check
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    // Second call: engineer email check
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: "profile-1" }] });
    // Third call: rate limit check
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "0" }] });
    // Fourth call: insert
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "agent-new", name: "test-agent", status: "pending" }],
    });

    const result = await registerAgent({
      name: "test-agent",
      description: "A test agent",
      engineerEmail: "dev@example.com",
    });

    expect(result).toEqual({
      id: "agent-new",
      name: "test-agent",
      status: "pending",
    });
  });
});

describe("listPendingAgentsForEmail", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns pending agents for given email", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        { id: "agent-1", name: "bot-1", description: "desc", created_at: "2026-01-01" },
      ],
    });

    const result = await listPendingAgentsForEmail("dev@example.com");

    expect(result).toEqual([
      { id: "agent-1", name: "bot-1", description: "desc", createdAt: "2026-01-01" },
    ]);
  });
});

describe("approveAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("approves a pending agent and sets it active", async () => {
    // Agent fetch (FOR UPDATE)
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "agent-1", engineer_email: "dev@example.com", status: "pending" }],
    });
    // Profile email fetch
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ email: "dev@example.com" }],
    });
    // Update query
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });

    await approveAgent("agent-1", "profile-1", "user");

    expect(mocks.queryDb).toHaveBeenCalledTimes(3);
  });

  test("throws when approver email does not match engineer email", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "agent-1", engineer_email: "owner@example.com", status: "pending" }],
    });
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ email: "different@example.com" }],
    });

    await expect(approveAgent("agent-1", "profile-2", "user")).rejects.toThrow(
      "You do not have permission to approve this agent."
    );
  });

  test("throws when agent is not in pending status", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "agent-1", engineer_email: "dev@example.com", status: "active" }],
    });

    await expect(approveAgent("agent-1", "profile-1", "user")).rejects.toThrow(
      "Agent is not in pending status."
    );
  });
});

describe("rejectAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("rejects a pending agent and marks it suspended", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "agent-1", engineer_email: "dev@example.com", status: "pending" }],
    });
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ email: "dev@example.com" }],
    });
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });

    await rejectAgent("agent-1", "profile-1", "user");

    expect(mocks.queryDb).toHaveBeenCalledTimes(3);
  });

  test("throws when agent is not in pending status", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "agent-1", engineer_email: "dev@example.com", status: "active" }],
    });

    await expect(rejectAgent("agent-1", "profile-1", "user")).rejects.toThrow(
      "Agent is not in pending status."
    );
  });
});
