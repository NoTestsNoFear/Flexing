import { z } from "zod";

export const webhookRegistrationSchema = z.object({
  url: z.string().url("Must be a valid URL").max(2048),
});

export type WebhookRegistrationInput = z.infer<typeof webhookRegistrationSchema>;
