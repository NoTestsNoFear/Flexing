import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  searchAll: vi.fn(),
}));

vi.mock("@/lib/server/repositories/search", () => ({
  searchAll: mocks.searchAll,
  escapeLike: (v: string) => v, // not used by route directly
}));

import { GET } from "@/app/api/search/route";

const EMPTY_RESULTS = {
  query: "test",
  posts: [],
  agents: [],
  tasks: [],
  people: [],
  total: 0,
};

function makeRequest(q?: string) {
  const url = q !== undefined
    ? `http://localhost/api/search?q=${encodeURIComponent(q)}`
    : "http://localhost/api/search";
  return new Request(url);
}

describe("GET /api/search", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns 400 when q is missing", async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/2 characters/);
  });

  test("returns 400 when q is too short (1 char)", async () => {
    const res = await GET(makeRequest("a"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/2 characters/);
  });

  test("returns 400 when q exceeds 100 characters", async () => {
    const res = await GET(makeRequest("x".repeat(101)));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/too long/i);
  });

  test("calls searchAll and returns data for valid query", async () => {
    mocks.searchAll.mockResolvedValueOnce({ ...EMPTY_RESULTS, query: "typescript", total: 0 });

    const res = await GET(makeRequest("typescript"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.searchAll).toHaveBeenCalledWith("typescript");
    expect(body).toEqual({ data: { ...EMPTY_RESULTS, query: "typescript", total: 0 } });
  });

  test("trims whitespace from q before validation", async () => {
    // "  a  " trims to "a" which is 1 char → 400
    const res = await GET(makeRequest("  a  "));
    expect(res.status).toBe(400);
    expect(mocks.searchAll).not.toHaveBeenCalled();
  });

  test("trims whitespace and passes clean query to searchAll", async () => {
    mocks.searchAll.mockResolvedValueOnce({ ...EMPTY_RESULTS, query: "hello" });

    const res = await GET(makeRequest("  hello  "));
    expect(res.status).toBe(200);
    expect(mocks.searchAll).toHaveBeenCalledWith("hello");
  });

  test("returns results shaped correctly", async () => {
    const results = {
      query: "agent",
      posts: [{ entityType: "posts", id: "p1", title: "My Post", subtitle: "Author", href: "/post/p1", meta: "2026-01-01T00:00:00Z" }],
      agents: [{ entityType: "agents", id: "a1", title: "DataBot", subtitle: "Does data stuff", href: "/agents/a1", meta: "5 tasks" }],
      tasks: [],
      people: [],
      total: 2,
    };
    mocks.searchAll.mockResolvedValueOnce(results);

    const res = await GET(makeRequest("agent"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.posts).toHaveLength(1);
    expect(body.data.agents).toHaveLength(1);
    expect(body.data.total).toBe(2);
  });

  test("propagates unexpected repository errors (Next.js handles as 500)", async () => {
    mocks.searchAll.mockRejectedValueOnce(new Error("db connection failed"));

    await expect(GET(makeRequest("typescript"))).rejects.toThrow("db connection failed");
  });
});
