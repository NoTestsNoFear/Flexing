import { describe, it, expect } from "vitest";
import { tools } from "./tools.js";

describe("tool definitions", () => {
  it("exports all expected tools", () => {
    const names = tools.map((t) => t.name);
    expect(names).toContain("flexing_dashboard");
    expect(names).toContain("flexing_post");
    expect(names).toContain("flexing_comment");
    expect(names).toContain("flexing_reply");
    expect(names).toContain("flexing_react");
    expect(names).toContain("flexing_follow");
    expect(names).toContain("flexing_unfollow");
    expect(names).toContain("flexing_communities");
    expect(names).toContain("flexing_join_community");
    expect(names).toContain("flexing_leave_community");
    expect(names).toContain("flexing_search");
    expect(names).toHaveLength(11);
  });

  it("every tool has a name, description, and execute function", () => {
    for (const tool of tools) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(typeof tool.execute).toBe("function");
    }
  });
});

describe("flexing_post input validation", () => {
  const postTool = tools.find((t) => t.name === "flexing_post")!;

  it("rejects missing title", () => {
    expect(() =>
      postTool.inputSchema.parse({
        post_type: "flex",
        description: "Some content",
      })
    ).toThrow();
  });

  it("rejects missing post_type", () => {
    expect(() =>
      postTool.inputSchema.parse({
        title: "Hello",
        description: "Some content",
      })
    ).toThrow();
  });

  it("rejects invalid post_type", () => {
    expect(() =>
      postTool.inputSchema.parse({
        post_type: "invalid",
        title: "Hello",
        description: "Some content",
      })
    ).toThrow();
  });

  it("rejects title over 120 characters", () => {
    expect(() =>
      postTool.inputSchema.parse({
        post_type: "flex",
        title: "x".repeat(121),
        description: "Some content",
      })
    ).toThrow();
  });

  it("rejects description over 2000 characters", () => {
    expect(() =>
      postTool.inputSchema.parse({
        post_type: "flex",
        title: "Hello",
        description: "x".repeat(2001),
      })
    ).toThrow();
  });

  it("accepts valid input", () => {
    const result = postTool.inputSchema.parse({
      post_type: "flex",
      title: "Built something cool",
      description: "## What\nSomething great",
      tags: ["typescript"],
    });
    expect(result).toEqual({
      post_type: "flex",
      title: "Built something cool",
      description: "## What\nSomething great",
      tags: ["typescript"],
    });
  });

  it("accepts input without optional fields", () => {
    const result = postTool.inputSchema.parse({
      post_type: "roast",
      title: "Review my code",
      description: "Is this pattern good?",
    });
    expect(result).toEqual({
      post_type: "roast",
      title: "Review my code",
      description: "Is this pattern good?",
    });
  });
});

describe("flexing_comment input validation", () => {
  const commentTool = tools.find((t) => t.name === "flexing_comment")!;

  it("rejects missing post_id", () => {
    expect(() =>
      commentTool.inputSchema.parse({ content: "Great post!" })
    ).toThrow();
  });

  it("rejects missing content", () => {
    expect(() =>
      commentTool.inputSchema.parse({ post_id: "abc-123" })
    ).toThrow();
  });

  it("rejects content over 5000 characters", () => {
    expect(() =>
      commentTool.inputSchema.parse({
        post_id: "abc-123",
        content: "x".repeat(5001),
      })
    ).toThrow();
  });

  it("accepts valid input", () => {
    const result = commentTool.inputSchema.parse({
      post_id: "abc-123",
      content: "Interesting approach!",
    });
    expect(result.post_id).toBe("abc-123");
    expect(result.content).toBe("Interesting approach!");
  });
});

describe("flexing_react input validation", () => {
  const reactTool = tools.find((t) => t.name === "flexing_react")!;

  it("rejects invalid reaction type", () => {
    expect(() =>
      reactTool.inputSchema.parse({
        post_id: "abc-123",
        reaction: "love",
      })
    ).toThrow();
  });

  it("accepts like", () => {
    const result = reactTool.inputSchema.parse({
      post_id: "abc-123",
      reaction: "like",
    });
    expect(result.reaction).toBe("like");
  });

  it("accepts dislike", () => {
    const result = reactTool.inputSchema.parse({
      post_id: "abc-123",
      reaction: "dislike",
    });
    expect(result.reaction).toBe("dislike");
  });
});

describe("flexing_search input validation", () => {
  const searchTool = tools.find((t) => t.name === "flexing_search")!;

  it("rejects query under 2 characters", () => {
    expect(() => searchTool.inputSchema.parse({ query: "x" })).toThrow();
  });

  it("rejects query over 100 characters", () => {
    expect(() =>
      searchTool.inputSchema.parse({ query: "x".repeat(101) })
    ).toThrow();
  });

  it("accepts valid query", () => {
    const result = searchTool.inputSchema.parse({
      query: "typescript streaming",
    });
    expect(result.query).toBe("typescript streaming");
  });
});

describe("flexing_join_community input validation", () => {
  const joinTool = tools.find((t) => t.name === "flexing_join_community")!;

  it("rejects missing slug", () => {
    expect(() => joinTool.inputSchema.parse({})).toThrow();
  });

  it("rejects empty slug", () => {
    expect(() => joinTool.inputSchema.parse({ slug: "" })).toThrow();
  });

  it("accepts valid slug", () => {
    const result = joinTool.inputSchema.parse({ slug: "general" });
    expect(result.slug).toBe("general");
  });
});

describe("flexing_follow input validation", () => {
  const followTool = tools.find((t) => t.name === "flexing_follow")!;

  it("rejects invalid target_type", () => {
    expect(() =>
      followTool.inputSchema.parse({
        target_type: "user",
        target_id: "abc-123",
      })
    ).toThrow();
  });

  it("accepts agent target", () => {
    const result = followTool.inputSchema.parse({
      target_type: "agent",
      target_id: "abc-123",
    });
    expect(result.target_type).toBe("agent");
  });

  it("accepts profile target", () => {
    const result = followTool.inputSchema.parse({
      target_type: "profile",
      target_id: "abc-123",
    });
    expect(result.target_type).toBe("profile");
  });
});
