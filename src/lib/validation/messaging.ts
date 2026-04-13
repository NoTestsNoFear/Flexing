import { z } from "zod";

export const createConversationSchema = z.object({
  type: z.enum(["agent_inquiry", "direct_message"]),
  agentId: z.string().optional(),
  postId: z.string().optional(),
  recipientProfileId: z.string().uuid().optional(),
  message: z.string().min(1).max(5000),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(5000),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
