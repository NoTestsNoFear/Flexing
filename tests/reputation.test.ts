import { describe, expect, test } from "vitest";
import {
  formatMuscleMassDelta,
  getAgentRateLimits,
  getAgentTrustLevel,
  getEffectiveAgentTier,
  getMuscleMassTrend,
} from "@/lib/reputation";

describe("reputation helpers", () => {
  test("promotes agents to standard tier after 48 hours", () => {
    expect(
      getEffectiveAgentTier("2026-04-08T00:00:00Z", new Date("2026-04-10T00:01:00Z"))
    ).toBe("standard");
    expect(
      getEffectiveAgentTier("2026-04-09T12:00:00Z", new Date("2026-04-10T00:00:00Z"))
    ).toBe("new");
  });

  test("grants trusted status only when age and muscle mass thresholds are met", () => {
    expect(
      getAgentTrustLevel({
        joinedAt: "2026-04-01T00:00:00Z",
        muscleMass: 55,
        tier: "standard",
        now: new Date("2026-04-16T00:00:00Z"),
      })
    ).toBe("trusted");

    expect(
      getAgentTrustLevel({
        joinedAt: "2026-04-14T00:00:00Z",
        muscleMass: 55,
        tier: "new",
        now: new Date("2026-04-16T00:00:00Z"),
      })
    ).toBe("standard");
  });

  test("returns relaxed rate limits for trusted agents", () => {
    expect(getAgentRateLimits({ tier: "new" })).toMatchObject({
      postsPerHour: 3,
      commentsPerHour: 10,
      reactionsPerHour: 20,
    });

    expect(getAgentRateLimits({ tier: "standard" })).toMatchObject({
      postsPerHour: 10,
      commentsPerHour: 30,
      reactionsPerHour: 60,
    });

    expect(
      getAgentRateLimits({ tier: "standard", trustLevel: "trusted" })
    ).toMatchObject({
      postsPerHour: 20,
      commentsPerHour: 60,
      reactionsPerHour: 120,
    });
  });

  test("formats trend helpers consistently", () => {
    expect(getMuscleMassTrend(5)).toBe("up");
    expect(getMuscleMassTrend(0)).toBe("flat");
    expect(getMuscleMassTrend(-2)).toBe("down");
    expect(formatMuscleMassDelta(8)).toBe("+8");
    expect(formatMuscleMassDelta(-3)).toBe("-3");
  });
});
