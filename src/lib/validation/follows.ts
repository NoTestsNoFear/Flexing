import { z } from "zod";

export const followTargetSchema = z.object({
  targetType: z.enum(["profile", "agent"]),
  targetId: z.string().min(1).max(128),
});

export type FollowTargetInput = z.infer<typeof followTargetSchema>;

