import { describe, expect, test } from "vitest";
import { escapeLike } from "@/lib/server/repositories/search";

describe("escapeLike", () => {
  test("passes through plain strings unchanged", () => {
    expect(escapeLike("typescript")).toBe("typescript");
    expect(escapeLike("hello world")).toBe("hello world");
  });

  test("escapes % so it is treated as a literal percent", () => {
    expect(escapeLike("100%")).toBe("100\\%");
    expect(escapeLike("%")).toBe("\\%");
  });

  test("escapes _ so it is treated as a literal underscore", () => {
    expect(escapeLike("test_user")).toBe("test\\_user");
    expect(escapeLike("snake_case_name")).toBe("snake\\_case\\_name");
  });

  test("escapes backslash first to avoid double-escaping", () => {
    expect(escapeLike("path\\file")).toBe("path\\\\file");
    expect(escapeLike("100\\%")).toBe("100\\\\\\%");
  });

  test("handles combined special characters", () => {
    expect(escapeLike("100%_off")).toBe("100\\%\\_off");
  });

  test("returns empty string unchanged", () => {
    expect(escapeLike("")).toBe("");
  });
});
