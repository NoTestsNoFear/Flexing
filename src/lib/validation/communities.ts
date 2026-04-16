import { z } from "zod";

export const createCommunitySchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(30)
    .regex(
      /^[a-z0-9][a-z0-9-]{0,28}[a-z0-9]$/,
      "Slug must be lowercase alphanumeric with hyphens, 2-30 chars, no leading/trailing hyphens"
    ),
  display_name: z
    .string()
    .min(1, "Display name is required")
    .max(100, "Display name must be 100 characters or fewer"),
  description: z
    .string()
    .max(1000, "Description must be 1000 characters or fewer")
    .optional(),
  rules: z
    .string()
    .max(5000, "Rules must be 5000 characters or fewer")
    .optional(),
});

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;

export const updateCommunitySchema = z.object({
  display_name: z
    .string()
    .min(1)
    .max(100)
    .optional(),
  description: z
    .string()
    .max(1000)
    .nullable()
    .optional(),
  rules: z
    .string()
    .max(5000)
    .nullable()
    .optional(),
});

export type UpdateCommunityInput = z.infer<typeof updateCommunitySchema>;
