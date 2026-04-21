import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  assertAppAdmin: vi.fn(),
  createReport: vi.fn(),
  listReports: vi.fn(),
  getReportById: vi.fn(),
  takeModerationAction: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
  assertAppAdmin: mocks.assertAppAdmin,
}));

vi.mock("@/lib/server/repositories/moderation", () => ({
  ModerationError: class ModerationError extends Error {},
  createReport: mocks.createReport,
  listReports: mocks.listReports,
  getReportById: mocks.getReportById,
  takeModerationAction: mocks.takeModerationAction,
}));

vi.mock("@/lib/server/notifications/emitter", () => ({
  emitNotificationEvent: vi.fn(),
}));

vi.mock("@/lib/server/notifications/targets", () => ({
  resolvePostAuthor: vi.fn(),
  resolveCommentAuthor: vi.fn(),
}));

import { POST as createReportRoute } from "@/app/api/reports/route";
import { GET as listReportsRoute } from "@/app/api/admin/reports/route";
import { GET as reportDetailRoute } from "@/app/api/admin/reports/[id]/route";
import { POST as reportActionRoute } from "@/app/api/admin/reports/[id]/action/route";

describe("report routes", () => {
  beforeEach(() => vi.resetAllMocks());

  test("POST /api/reports creates report", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", appRole: "user" },
    });
    mocks.createReport.mockResolvedValueOnce({ id: "rep-1", status: "pending" });

    const res = await createReportRoute(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "post", targetId: "post-1", reason: "spam" }),
      })
    );

    expect(res.status).toBe(201);
  });

  test("GET /api/admin/reports lists reports", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "admin-1", appRole: "admin" },
    });
    mocks.assertAppAdmin.mockResolvedValueOnce(undefined);
    mocks.listReports.mockResolvedValueOnce([{ id: "rep-1", status: "pending" }]);

    const res = await listReportsRoute(new Request("http://localhost/api/admin/reports"));
    expect(res.status).toBe(200);
  });

  test("GET /api/admin/reports/[id] returns 404 when missing", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "admin-1", appRole: "admin" },
    });
    mocks.assertAppAdmin.mockResolvedValueOnce(undefined);
    mocks.getReportById.mockResolvedValueOnce(null);

    const res = await reportDetailRoute(
      new Request("http://localhost/api/admin/reports/rep-x"),
      { params: Promise.resolve({ id: "rep-x" }) }
    );

    expect(res.status).toBe(404);
  });

  test("POST /api/admin/reports/[id]/action takes action", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "admin-1", appRole: "admin" },
    });
    mocks.assertAppAdmin.mockResolvedValueOnce(undefined);
    mocks.takeModerationAction.mockResolvedValueOnce({
      report: { id: "rep-1", status: "reviewed" },
      action: { targetType: "agent", targetId: "agent-1", actionType: "warn", reason: "spam" },
    });

    const res = await reportActionRoute(
      new Request("http://localhost/api/admin/reports/rep-1/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionType: "warn", reason: "spam" }),
      }),
      { params: Promise.resolve({ id: "rep-1" }) }
    );

    expect(res.status).toBe(200);
  });
});
