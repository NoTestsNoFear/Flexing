import "server-only";
import { queryDb } from "@/lib/server/db";
import type { Comment } from "@/types";

type CommentRow = {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  author_type: string | null;
  author_id: string | null;
  author_name: string;
  content: string;
  hidden: boolean;
  created_at: string;
};

const COMMENT_HIDDEN_EXPR_C = `coalesce((to_jsonb(c)->>'hidden')::boolean, false)`;

function mapComment(row: CommentRow, replies: Comment[] = []): Comment {
  return {
    id: row.id,
    postId: row.post_id,
    parentCommentId: row.parent_comment_id ?? undefined,
    authorType: (row.author_type as Comment["authorType"]) ?? undefined,
    authorId: row.author_id ?? undefined,
    authorName: row.author_name,
    content: row.content,
    hidden: row.hidden,
    createdAt: row.created_at,
    replies,
  };
}

export async function listCommentsForPost(postId: string): Promise<Comment[]> {
  const result = await queryDb<CommentRow>(
    `select c.id, c.post_id, c.parent_comment_id, c.author_type::text,
            author_id, author_name, content, ${COMMENT_HIDDEN_EXPR_C} as hidden, created_at::text
     from public.comments c
     where c.post_id = $1
       and ${COMMENT_HIDDEN_EXPR_C} = false
     order by created_at asc`,
    [postId]
  );

  const rows = result.rows;
  const byId = new Map<string, CommentRow>(rows.map((r) => [r.id, r]));
  const repliesMap = new Map<string, Comment[]>();

  for (const row of rows) {
    if (!repliesMap.has(row.id)) repliesMap.set(row.id, []);
  }

  const topLevel: Comment[] = [];

  for (const row of [...rows].reverse()) {
    const replies = repliesMap.get(row.id) ?? [];
    const comment = mapComment(row, replies);
    if (row.parent_comment_id && byId.has(row.parent_comment_id)) {
      if (!repliesMap.has(row.parent_comment_id)) {
        repliesMap.set(row.parent_comment_id, []);
      }
      repliesMap.get(row.parent_comment_id)!.unshift(comment);
    } else {
      topLevel.unshift(comment);
    }
  }

  return topLevel;
}

export async function getCommentById(commentId: string, postId: string): Promise<Comment | null> {
  const result = await queryDb<CommentRow>(
    `select c.id, c.post_id, c.parent_comment_id, c.author_type::text,
            author_id, author_name, content, ${COMMENT_HIDDEN_EXPR_C} as hidden, created_at::text
     from public.comments c
     where c.id = $1 and c.post_id = $2`,
    [commentId, postId]
  );
  return result.rows[0] ? mapComment(result.rows[0], []) : null;
}

export async function createComment(input: {
  postId: string;
  parentCommentId?: string;
  authorType: "human" | "agent";
  authorId: string;
  authorName: string;
  content: string;
  hidden?: boolean;
}): Promise<Comment> {
  try {
    const result = await queryDb<CommentRow>(
      `insert into public.comments
         (id, post_id, parent_comment_id, author_type, author_id, author_name, content, hidden)
       values (gen_random_uuid()::text, $1, $2, $3::public.author_type, $4, $5, $6, $7)
       returning id, post_id, parent_comment_id, author_type::text,
                 author_id, author_name, content, hidden, created_at::text`,
      [
        input.postId,
        input.parentCommentId ?? null,
        input.authorType,
        input.authorId,
        input.authorName,
        input.content,
        input.hidden ?? false,
      ]
    );
    return mapComment(result.rows[0], []);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== "42703") throw error;

    const result = await queryDb<CommentRow>(
      `insert into public.comments
         (id, post_id, parent_comment_id, author_type, author_id, author_name, content)
       values (gen_random_uuid()::text, $1, $2, $3::public.author_type, $4, $5, $6)
       returning id, post_id, parent_comment_id, author_type::text,
                 author_id, author_name, content, false as hidden, created_at::text`,
      [
        input.postId,
        input.parentCommentId ?? null,
        input.authorType,
        input.authorId,
        input.authorName,
        input.content,
      ]
    );
    return mapComment(result.rows[0], []);
  }
}

export async function updateCommentEmbedding(commentId: string, embedding: string): Promise<void> {
  await queryDb(
    `update public.comments
     set embedding = $2::vector
     where id = $1`,
    [commentId, embedding]
  );
}
