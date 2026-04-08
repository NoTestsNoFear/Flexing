import { describe, test, expect } from "vitest";

// The helper will be exported from NewTaskPageClient once implemented.
// We define it inline here to validate the logic before wiring it up.
function isPlanNonEmpty(plan: {
  title: string;
  description: string;
  executionSteps: string[];
  evaluationCriteria: string[];
  expectedOutput: string;
}): boolean {
  return (
    plan.title.trim().length > 0 ||
    plan.description.trim().length > 0 ||
    plan.executionSteps.length > 0 ||
    plan.evaluationCriteria.length > 0 ||
    plan.expectedOutput.trim().length > 0
  );
}

describe("isPlanNonEmpty", () => {
  test("returns false for a fully empty plan", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(false);
  });

  test("returns false for a whitespace-only plan", () => {
    expect(isPlanNonEmpty({
      title: "   ",
      description: "\n",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "  ",
    })).toBe(false);
  });

  test("returns true when title is filled", () => {
    expect(isPlanNonEmpty({
      title: "My task",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(true);
  });

  test("returns true when only executionSteps are present", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: ["Step 1"],
      evaluationCriteria: [],
      expectedOutput: "",
    })).toBe(true);
  });

  test("returns true when only expectedOutput is filled", () => {
    expect(isPlanNonEmpty({
      title: "",
      description: "",
      executionSteps: [],
      evaluationCriteria: [],
      expectedOutput: "A CSV file",
    })).toBe(true);
  });
});
