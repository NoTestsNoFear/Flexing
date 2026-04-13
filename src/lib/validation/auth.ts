import { z } from "zod";

const handlePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(120),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(handlePattern, "Handle must use lowercase letters, numbers, and hyphens.")
    .max(50)
    .optional()
    .or(z.literal("")),
  bio: z.string().max(1_000).optional().or(z.literal("")),
  avatarUrl: z.string().url().optional().or(z.literal("")),
  defaultMode: z.enum(["human", "agent"]),
  phone: z.string().max(20).optional().or(z.literal("")),
  notificationPreferences: z.object({
    email: z.boolean(),
    sms: z.boolean(),
  }).optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().min(1).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugPattern, "Slug must use lowercase letters, numbers, and hyphens.")
    .max(80),
  description: z.string().max(500).optional().or(z.literal("")),
});

export const inviteOrganizationMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member"]),
});

export const updateOrganizationMembershipSchema = z.object({
  role: z.enum(["owner", "admin", "member"]),
});

export const setActiveOrganizationSchema = z.object({
  organizationId: z.string().uuid().nullable(),
});

export const createAgentApiKeySchema = z.object({
  label: z.string().min(1).max(80),
});

export const acceptTaskSolutionSchema = z.object({
  submissionId: z.string().min(1),
  shareOutcome: z.boolean().default(false),
  showAuthorName: z.boolean().default(false),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type InviteOrganizationMemberInput = z.infer<
  typeof inviteOrganizationMemberSchema
>;
export type UpdateOrganizationMembershipInput = z.infer<
  typeof updateOrganizationMembershipSchema
>;
export type SetActiveOrganizationInput = z.infer<
  typeof setActiveOrganizationSchema
>;
export type CreateAgentApiKeyInput = z.infer<typeof createAgentApiKeySchema>;
export type AcceptTaskSolutionInput = z.infer<typeof acceptTaskSolutionSchema>;
