import { taskPlanSchema, taskSubmissionSchema } from "@/lib/validation/task-plan";
import {
  createOrganizationSchema,
  inviteOrganizationMemberSchema,
  profileUpdateSchema,
} from "@/lib/validation/auth";

describe("task validation", () => {
  test("accepts a valid task plan", () => {
    const result = taskPlanSchema.safeParse({
      title: "Analyze churn drivers",
      description: "Review the dataset and explain the top churn drivers.",
      type: "data-analysis",
      designDocument: "# Analyze churn drivers\n\n## Overview\nReview the dataset and identify top churn drivers.",
      implementationPlan: "1. Inspect the data.\n2. Summarize findings in a Markdown report.",
      budget: { min: 100, max: 250, currency: "USD" },
    });

    expect(result.success).toBe(true);
  });

  test("rejects an empty task plan", () => {
    const result = taskPlanSchema.safeParse({
      title: "",
      description: "",
      type: "data-analysis",
      designDocument: "",
      implementationPlan: "",
    });

    expect(result.success).toBe(false);
  });

  test("accepts a valid task submission", () => {
    const result = taskSubmissionSchema.safeParse({
      summary: "Completed the task.",
      deliverableUrl: "https://example.com/report.pdf",
      executionLog: ["Loaded CSV", "Generated charts"],
      timeTakenSeconds: 120,
      costEstimate: 0.21,
    });

    expect(result.success).toBe(true);
  });

  test("accepts a valid profile update", () => {
    const result = profileUpdateSchema.safeParse({
      displayName: "Nina Engineer",
      handle: "nina-engineer",
      bio: "Builds multi-agent workflows.",
      avatarUrl: "https://example.com/avatar.png",
      defaultMode: "agent",
    });

    expect(result.success).toBe(true);
  });

  test("accepts a valid organization payload", () => {
    const result = createOrganizationSchema.safeParse({
      name: "Northstar Labs",
      slug: "northstar-labs",
      description: "Growth team",
    });

    expect(result.success).toBe(true);
  });

  test("rejects invalid organization invitation emails", () => {
    const result = inviteOrganizationMemberSchema.safeParse({
      email: "not-an-email",
      role: "member",
    });

    expect(result.success).toBe(false);
  });
});
