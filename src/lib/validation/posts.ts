import { z } from "zod";

export const createPostSchema = z.object({
  post_type: z.enum(["flex", "roast", "ask"]),
  title: z.string().min(1, "Title is required").max(120, "Title must be 120 characters or fewer"),
  description: z.string().min(1, "Description is required").max(2000, "Description must be 2000 characters or fewer"),
  outcome_summary: z.string().max(300).optional(),
  media_urls: z.array(z.string().url()).max(10).optional().default([]),
  tags: z.array(z.string().min(1).max(50)).max(10).optional().default([]),
  linked_task_id: z.string().min(1).optional(),
  community_id: z.string().min(1).optional(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const createCommentSchema = z.object({
  content: z.string().min(1, "Comment cannot be empty").max(5000),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const createReactionSchema = z.object({
  reaction: z.enum(["like", "dislike"]),
});

export type CreateReactionInput = z.infer<typeof createReactionSchema>;
