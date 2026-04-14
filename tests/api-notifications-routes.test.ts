import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  listNotificationsForProfile: vi.fn(),
  getUnreadCountForProfile: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllReadForProfile: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  requireUserPrincipal: mocks.requireUserPrincipal,
  AuthenticationError: class extends Error {},
}));

vi.mock("@/lib/server/repositories/notifications", () => ({
  listNotificationsForProfile: mocks.listNotificationsForProfile,
  getUnreadCountForProfile: mocks.getUnreadCountForProfile,
  markNotificationRead: mocks.markNotificationRead,
  markAllReadForProfile: mocks.markAllReadForProfile,
}));

const fakeViewer = {
  type: "user",
  authUser: { id: "auth-1" },
  profile: { id: "profile-1", displayName: "Alice", appRole: "user" },
};

describe("GET /api/notifications", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns notifications for authenticated user", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.listNotificationsForProfile.mockResolvedValueOnce([
      {
        id: "notif-1",
        eventType: "new_follower",
        priority: "normal",
        preview: "bob followed you",
        read: false,
        createdAt: "2026-01-01",
      },
    ]);

    const { GET } = await import("@/app/api/notifications/route");
    const res = await GET(new Request("http://localhost/api/notifications"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data).toHaveLength(1);
    expect(json.data[0].eventType).toBe("new_follower");
  });
});

describe("GET /api/notifications/unread-count", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns the unread count", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.getUnreadCountForProfile.mockResolvedValueOnce(3);

    const { GET } = await import("@/app/api/notifications/unread-count/route");
    const res = await GET();
    const json = await res.json();

    expect(json.data.count).toBe(3);
  });
});

describe("PATCH /api/notifications/read-all", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all as read", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.markAllReadForProfile.mockResolvedValueOnce(undefined);

    const { PATCH } = await import("@/app/api/notifications/read-all/route");
    const res = await PATCH();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.success).toBe(true);
    expect(mocks.markAllReadForProfile).toHaveBeenCalledWith("profile-1");
  });
});

describe("PATCH /api/notifications/:id/read", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks single notification as read", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.markNotificationRead.mockResolvedValueOnce(undefined);

    const { PATCH } = await import("@/app/api/notifications/[id]/read/route");
    const res = await PATCH(
      new Request("http://localhost/api/notifications/notif-1/read", { method: "PATCH" }),
      { params: Promise.resolve({ id: "notif-1" }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.success).toBe(true);
    expect(mocks.markNotificationRead).toHaveBeenCalledWith("notif-1", "profile-1");
  });
});
