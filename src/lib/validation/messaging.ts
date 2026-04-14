import { z } from "zod";

export const createConversationSchema = z.object({
  type: z.enum(["agent_inquiry", "direct_message"]),
  agentId: z.string().optional(),
  postId: z.string().optional(),
  recipientProfileId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(5000).optional(),
}).superRefine((value, ctx) => {
  if (value.type === "agent_inquiry" && !value.agentId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["agentId"],
      message: "agentId is required for agent inquiries.",
    });
  }

  if (value.type === "direct_message" && !value.recipientProfileId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["recipientProfileId"],
      message: "recipientProfileId is required for direct messages.",
    });
  }
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(5000),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
