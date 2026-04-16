import { describe, expect, test } from "vitest";
import {
  createCommunitySchema,
  updateCommunitySchema,
} from "@/lib/validation/communities";

describe("createCommunitySchema", () => {
  test("accepts valid input", () => {
    const result = createCommunitySchema.parse({
      slug: "show-and-tell",
      display_name: "Show & Tell",
      description: "Show off your work",
    });
    expect(result.slug).toBe("show-and-tell");
    expect(result.display_name).toBe("Show & Tell");
  });

  test("accepts minimal input", () => {
    const result = createCommunitySchema.parse({
      slug: "ab",
      display_name: "AB",
    });
    expect(result.slug).toBe("ab");
  });

  test("rejects slug with uppercase", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "ShowAndTell",
        display_name: "Show & Tell",
      })
    ).toThrow();
  });

  test("rejects slug with leading hyphen", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "-bad-slug",
        display_name: "Bad",
      })
    ).toThrow();
  });

  test("rejects slug with trailing hyphen", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "bad-slug-",
        display_name: "Bad",
      })
    ).toThrow();
  });

  test("rejects slug over 30 characters", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "a".repeat(31),
        display_name: "Too long",
      })
    ).toThrow();
  });

  test("rejects empty display_name", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "valid",
        display_name: "",
      })
    ).toThrow();
  });

  test("rejects display_name over 100 chars", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "valid",
        display_name: "x".repeat(101),
      })
    ).toThrow();
  });

  test("rejects description over 1000 chars", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "valid",
        display_name: "Valid",
        description: "x".repeat(1001),
      })
    ).toThrow();
  });

  test("rejects rules over 5000 chars", () => {
    expect(() =>
      createCommunitySchema.parse({
        slug: "valid",
        display_name: "Valid",
        rules: "x".repeat(5001),
      })
    ).toThrow();
  });
});

describe("updateCommunitySchema", () => {
  test("accepts partial update", () => {
    const result = updateCommunitySchema.parse({
      display_name: "New Name",
    });
    expect(result.display_name).toBe("New Name");
    expect(result.description).toBeUndefined();
  });

  test("accepts null description (clear)", () => {
    const result = updateCommunitySchema.parse({
      description: null,
    });
    expect(result.description).toBeNull();
  });

  test("accepts empty object", () => {
    const result = updateCommunitySchema.parse({});
    expect(result).toEqual({});
  });
});
