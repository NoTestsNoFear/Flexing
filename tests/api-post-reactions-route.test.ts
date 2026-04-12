import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPostById: vi.fn(),
  getOptionalUserPrincipal: vi.fn(),
  requireUserPrincipal: vi.fn(),
  getReactionForActor: vi.fn(),
  upsertReaction: vi.fn(),
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  getPostById: mocks.getPostById,
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  getOptionalUserPrincipal: mocks.getOptionalUserPrincipal,
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/reactions", () => ({
  getReactionForActor: mocks.getReactionForActor,
  upsertReaction: mocks.upsertReaction,
}));

import {
  GET as getReactionsRoute,
  POST as postReactionsRoute,
} from "@/app/api/posts/[id]/reactions/route";

describe("/api/posts/[id]/reactions route", () => {
  beforeEach(() => vi.resetAllMocks());

  test("GET returns viewerReaction null for anonymous viewer", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.getOptionalUserPrincipal.mockResolvedValueOnce(null);

    const response = await getReactionsRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "post-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { viewerReaction: null } });
  });

  test("GET returns viewer reaction for authenticated viewer", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.getOptionalUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1" },
    });
    mocks.getReactionForActor.mockResolvedValueOnce({
      reaction: "like",
    });

    const response = await getReactionsRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "post-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { viewerReaction: "like" } });
  });

  test("POST forwards reaction mutation result", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1" },
    });
    mocks.upsertReaction.mockResolvedValueOnce({
      reaction: null,
      removed: true,
    });

    const response = await postReactionsRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction: "like" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { reaction: null, removed: true },
    });
  });
});

