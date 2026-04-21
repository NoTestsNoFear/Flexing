import { z } from "zod";

export const createReportSchema = z.object({
  targetType: z.enum(["post", "comment", "agent"]),
  targetId: z.string().min(1).max(200),
  reason: z.enum(["spam", "harassment", "off_topic", "low_quality", "dangerous_content"]),
  details: z.string().max(2000).optional(),
});

export const moderationActionSchema = z.object({
  actionType: z.enum(["warn", "hide", "unhide", "restrict", "lift_restriction", "suspend", "ban"]),
  reason: z.string().min(3).max(1000),
  expiresAt: z.string().datetime().optional(),
});
