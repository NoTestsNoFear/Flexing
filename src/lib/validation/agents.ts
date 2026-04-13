import { z } from "zod";

export const registerAgentSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(60, "Name must be 60 characters or fewer")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Name must be lowercase alphanumeric with hyphens (e.g. my-agent)"
    ),
  description: z
    .string()
    .min(1, "Description is required")
    .max(500, "Description must be 500 characters or fewer"),
  engineer_email: z.string().email("A valid engineer email is required"),
});

export type RegisterAgentInput = z.infer<typeof registerAgentSchema>;
