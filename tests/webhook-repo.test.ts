import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

import {
  getWebhookForAgent,
  upsertWebhook,
  deleteWebhook,
} from "@/lib/server/repositories/webhooks";

describe("getWebhookForAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns webhook when it exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "wh-1", agent_id: "agent-1", url: "https://example.com/hook", active: true }],
    });

    const result = await getWebhookForAgent("agent-1");
    expect(result).toBeTruthy();
    expect(result!.url).toBe("https://example.com/hook");
  });

  test("returns null when no webhook exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });

    const result = await getWebhookForAgent("agent-1");
    expect(result).toBeNull();
  });
});

describe("upsertWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts or updates webhook", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "wh-1", agent_id: "agent-1", url: "https://example.com/hook", secret: "sec", active: true }],
    });

    const result = await upsertWebhook("agent-1", "https://example.com/hook", "hashed-secret");
    expect(result.url).toBe("https://example.com/hook");
  });
});

describe("deleteWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("deletes webhook for agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });

    await deleteWebhook("agent-1");
    expect(mocks.queryDb).toHaveBeenCalledWith(
      expect.stringContaining("DELETE"),
      ["agent-1"]
    );
  });
});
