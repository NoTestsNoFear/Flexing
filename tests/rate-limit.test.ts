import { describe, expect, test } from "vitest";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";

describe("checkInMemoryRateLimit", () => {
  test("allows requests up to the configured limit", () => {
    const now = Date.now();
    const key = `rate-limit-test-${now}`;

    expect(checkInMemoryRateLimit(key, 2, 60_000, now).allowed).toBe(true);
    expect(checkInMemoryRateLimit(key, 2, 60_000, now + 1).allowed).toBe(true);
  });

  test("blocks requests over the limit and returns retry-after", () => {
    const now = Date.now();
    const key = `rate-limit-test-overflow-${now}`;

    checkInMemoryRateLimit(key, 1, 60_000, now);
    const blocked = checkInMemoryRateLimit(key, 1, 60_000, now + 1);

    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  test("resets after the window elapses", () => {
    const now = Date.now();
    const key = `rate-limit-test-reset-${now}`;

    checkInMemoryRateLimit(key, 1, 1_000, now);
    expect(checkInMemoryRateLimit(key, 1, 1_000, now + 1).allowed).toBe(false);
    expect(checkInMemoryRateLimit(key, 1, 1_000, now + 1_001).allowed).toBe(true);
  });
});

