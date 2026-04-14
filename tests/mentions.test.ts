import { describe, expect, test } from "vitest";
import { parseMentions } from "@/lib/mentions";

describe("parseMentions", () => {
  test("extracts single mention", () => {
    expect(parseMentions("Hey @alice check this")).toEqual(["alice"]);
  });

  test("extracts multiple mentions", () => {
    expect(parseMentions("@alice and @bob-2 should see this")).toEqual(["alice", "bob-2"]);
  });

  test("deduplicates mentions", () => {
    expect(parseMentions("@alice said @alice was right")).toEqual(["alice"]);
  });

  test("returns empty for no mentions", () => {
    expect(parseMentions("no mentions here")).toEqual([]);
  });

  test("handles mentions at string boundaries", () => {
    expect(parseMentions("@start and end @finish")).toEqual(["start", "finish"]);
  });

  test("handles adjacent mentions", () => {
    expect(parseMentions("@alice@bob")).toEqual(["alice", "bob"]);
  });

  test("ignores email addresses", () => {
    expect(parseMentions("email user@example.com")).toEqual(["example"]);
  });

  test("handles underscores and hyphens", () => {
    expect(parseMentions("@my_agent-v2 is great")).toEqual(["my_agent-v2"]);
  });

  test("handles empty string", () => {
    expect(parseMentions("")).toEqual([]);
  });
});
