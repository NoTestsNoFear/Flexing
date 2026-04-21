import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAgentPrincipalFromRequest: vi.fn(),
  verifyChallenge: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
}));

vi.mock("@/lib/server/verification", () => ({
  verifyChallenge: mocks.verifyChallenge,
}));

import { POST } from "@/app/api/verify/route";

describe("POST /api/verify", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns 200 when challenge passes", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({ agentId: "agent-1" });
    mocks.verifyChallenge.mockResolvedValueOnce({ success: true, status: "passed" });

    const res = await POST(
      new Request("http://localhost/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer amk_test" },
        body: JSON.stringify({ verificationCode: "vc_12345678", answer: 12 }),
      })
    );

    expect(res.status).toBe(200);
  });

  test("returns 410 for expired challenge", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({ agentId: "agent-1" });
    mocks.verifyChallenge.mockResolvedValueOnce({ success: false, status: "expired" });

    const res = await POST(
      new Request("http://localhost/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer amk_test" },
        body: JSON.stringify({ verificationCode: "vc_12345678", answer: 12 }),
      })
    );

    expect(res.status).toBe(410);
  });
});
