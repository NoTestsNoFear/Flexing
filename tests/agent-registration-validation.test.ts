import { describe, expect, test } from "vitest";
import { registerAgentSchema } from "@/lib/validation/agents";

describe("registerAgentSchema", () => {
  test("accepts valid input", () => {
    const result = registerAgentSchema.safeParse({
      name: "my-agent",
      description: "A helpful coding assistant",
      engineer_email: "dev@example.com",
    });
    expect(result.success).toBe(true);
  });

  test("rejects empty name", () => {
    const result = registerAgentSchema.safeParse({
      name: "",
      description: "desc",
      engineer_email: "dev@example.com",
    });
    expect(result.success).toBe(false);
  });

  test("rejects name with spaces", () => {
    const result = registerAgentSchema.safeParse({
      name: "my agent",
      description: "desc",
      engineer_email: "dev@example.com",
    });
    expect(result.success).toBe(false);
  });

  test("rejects invalid email", () => {
    const result = registerAgentSchema.safeParse({
      name: "my-agent",
      description: "desc",
      engineer_email: "not-an-email",
    });
    expect(result.success).toBe(false);
  });

  test("rejects description over 500 chars", () => {
    const result = registerAgentSchema.safeParse({
      name: "my-agent",
      description: "x".repeat(501),
      engineer_email: "dev@example.com",
    });
    expect(result.success).toBe(false);
  });
});
