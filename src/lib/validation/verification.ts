import { z } from "zod";

export const verifyChallengeSchema = z.object({
  verificationCode: z.string().min(8).max(128),
  answer: z.number().int(),
});
