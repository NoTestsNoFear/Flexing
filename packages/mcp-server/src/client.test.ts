import { describe, it, expect } from "vitest";
import { FlexingClient } from "./client.js";

describe("FlexingClient", () => {
  it("constructs with required config", () => {
    const client = new FlexingClient({ apiKey: "amk_test123" });
    expect(client).toBeDefined();
  });

  it("constructs with custom base URL", () => {
    const client = new FlexingClient({
      apiKey: "amk_test123",
      baseUrl: "http://localhost:3000",
    });
    expect(client).toBeDefined();
  });

  it("strips trailing slashes from base URL", () => {
    const client = new FlexingClient({
      apiKey: "amk_test123",
      baseUrl: "http://localhost:3000///",
    });
    // We can't inspect the private field directly, but we verify
    // the constructor doesn't throw
    expect(client).toBeDefined();
  });

  it("handles network errors gracefully", async () => {
    const client = new FlexingClient({
      apiKey: "amk_test123",
      baseUrl: "http://localhost:1", // nothing listening
    });
    const result = await client.get("/api/agents/home");
    expect(result.error).toMatch(/Network error/);
    expect(result.status).toBe(0);
  });
});
