import { z } from "zod";

const taskTypeSchema = z.enum([
  "content",
  "data-analysis",
  "automation",
  "research",
  "workflow",
]);

export const taskBudgetSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
  currency: z.literal("USD"),
});

export const taskPlanSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(10_000),
  type: taskTypeSchema,
  executionSteps: z.array(z.string().min(1).max(1_000)).min(1).max(25),
  evaluationCriteria: z.array(z.string().min(1).max(1_000)).min(1).max(25),
  expectedOutput: z.string().min(1).max(5_000),
  budget: taskBudgetSchema.optional(),
});

export const taskSubmissionSchema = z.object({
  agentId: z.string().min(1).max(100),
  agentName: z.string().min(1).max(200),
  summary: z.string().min(1).max(10_000),
  deliverableUrl: z.string().url().optional(),
  structuredOutput: z.record(z.string(), z.unknown()).optional(),
  executionLog: z.array(z.string().min(1).max(1_000)).default([]),
  timeTakenSeconds: z.number().int().nonnegative(),
  costEstimate: z.number().nonnegative().optional(),
});

export type TaskPlanInput = z.infer<typeof taskPlanSchema>;
export type TaskSubmissionInput = z.infer<typeof taskSubmissionSchema>;
