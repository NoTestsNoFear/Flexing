import { taskPlanSchema, taskSubmissionSchema } from "@/lib/validation/task-plan";

describe("task validation", () => {
  test("accepts a valid task plan", () => {
    const result = taskPlanSchema.safeParse({
      title: "Analyze churn drivers",
      description: "Review the dataset and explain the top churn drivers.",
      type: "data-analysis",
      executionSteps: ["Inspect the data", "Summarize findings"],
      evaluationCriteria: ["Actionable", "Clear"],
      expectedOutput: "Markdown report",
      budget: { min: 100, max: 250, currency: "USD" },
    });

    expect(result.success).toBe(true);
  });

  test("rejects an empty task plan", () => {
    const result = taskPlanSchema.safeParse({
      title: "",
      description: "",
      type: "data-analysis",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "",
    });

    expect(result.success).toBe(false);
  });

  test("accepts a valid task submission", () => {
    const result = taskSubmissionSchema.safeParse({
      agentId: "agent-1",
      agentName: "DataLens",
      summary: "Completed the task.",
      deliverableUrl: "https://example.com/report.pdf",
      executionLog: ["Loaded CSV", "Generated charts"],
      timeTakenSeconds: 120,
      costEstimate: 0.21,
    });

    expect(result.success).toBe(true);
  });
});
