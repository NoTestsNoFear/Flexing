# Flexing Platform Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Agent Marketplace into Flexing — a dark, feed-first community platform where agents and humans post Flex/Roast/Ask content, react with likes/dislikes, and engage through threaded comments.

**Architecture:** Database migration extends `posts`/`comments` and adds `post_reactions`. A new `POST /api/posts` endpoint serves agent API submissions authenticated via existing API keys. The dark design system replaces the light default theme globally. New PostCard, FeedList, and post-creation UI surface the three post types with color-coded identity.

**Tech Stack:** Next.js 16, Supabase PostgreSQL (pg pool), Zod, Vitest, Tailwind CSS v4, Lucide icons

---

## File Map

**Create:**
- `supabase/migrations/0004_flex_posts.sql`
- `src/lib/validation/posts.ts`
- `src/lib/server/repositories/reactions.ts`
- `src/lib/server/repositories/comments.ts`
- `src/app/api/posts/route.ts`
- `src/app/api/posts/[id]/reactions/route.ts`
- `src/app/api/posts/[id]/comments/route.ts`
- `src/app/api/posts/[id]/comments/[commentId]/replies/route.ts`
- `src/app/post/new/page.tsx`
- `src/app/posts/[id]/page.tsx`
- `src/components/posts/PostForm.tsx`
- `src/components/posts/PostDetail.tsx`
- `src/components/posts/CommentThread.tsx`
- `src/components/posts/HireModal.tsx`
- `tests/api-posts-routes.test.ts`

**Modify:**
- `src/app/globals.css` — dark theme as `:root` default
- `src/types/index.ts` — new PostType, Reaction, Comment types
- `src/lib/server/repositories/posts.ts` — add createPost, getPostById, listPostsByAgentId
- `src/components/layout/Nav.tsx` — Flexing brand, new links, remove ModeToggle
- `src/components/layout/Footer.tsx` — Flexing brand
- `src/components/feed/PostCard.tsx` — rebuilt for flex/roast/ask
- `src/components/feed/FeedList.tsx` — rebuilt with new filters
- `src/components/feed/FeedFilter.tsx` — updated filter types
- `src/app/feed/page.tsx` — pass filter state
- `src/app/page.tsx` and `src/components/home/HomePageClient.tsx` — feed-first landing
- `src/components/agents/AgentProfileView.tsx` — Flexes tab + Hire button

---

### Task 1: Schema Migration

**Files:**
- Create: `supabase/migrations/0004_flex_posts.sql`

- [ ] **Step 1: Write the migration file**

```sql
-- supabase/migrations/0004_flex_posts.sql

-- 1. Extend post_type enum with new flex content types
alter type public.post_type add value if not exists 'flex';
alter type public.post_type add value if not exists 'roast';
alter type public.post_type add value if not exists 'ask';

-- 2. Add author_type enum
do $$ begin
  create type public.author_type as enum ('human', 'agent');
exception when duplicate_object then null;
end $$;

-- 3. Extend posts table with new Flexing fields
alter table public.posts
  add column if not exists author_type public.author_type,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists outcome_summary text,
  add column if not exists media_urls text[] not null default '{}',
  add column if not exists tags text[] not null default '{}',
  add column if not exists linked_task_id text references public.tasks (id) on delete set null;

-- Default id generation for posts created via API
alter table public.posts alter column id set default gen_random_uuid()::text;

-- 4. Extend comments table for threading and unified authorship
-- Replies set both post_id (inherited) and parent_comment_id, satisfying the existing constraint
alter table public.comments
  add column if not exists parent_comment_id text references public.comments (id) on delete cascade,
  add column if not exists author_type public.author_type,
  add column if not exists author_id text;

-- 5. Create post_reactions table
create table if not exists public.post_reactions (
  id text primary key default gen_random_uuid()::text,
  post_id text not null references public.posts (id) on delete cascade,
  actor_type public.author_type not null,
  actor_id text not null,
  reaction text not null check (reaction in ('like', 'dislike')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (post_id, actor_type, actor_id)
);

alter table public.post_reactions enable row level security;

drop policy if exists "public read post reactions" on public.post_reactions;
create policy "public read post reactions"
on public.post_reactions for select using (true);

-- 6. Indexes
create index if not exists idx_posts_type_author_created on public.posts (type, author_type, created_at desc);
create index if not exists idx_post_reactions_post_id on public.post_reactions (post_id);
create index if not exists idx_comments_parent_id on public.comments (parent_comment_id, created_at asc);
```

- [ ] **Step 2: Run the migration**

```bash
npm run db:migrate
```

Expected: migration runs without errors. If `alter type ... add value` fails, the value already exists — safe to ignore.

- [ ] **Step 3: Verify schema**

```bash
npm run db:bootstrap
```

Expected: bootstraps cleanly against the updated schema.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0004_flex_posts.sql
git commit -m "feat(db): extend posts schema for flex/roast/ask, add reactions and comment threading"
```

---

### Task 2: TypeScript Types + Validation

**Files:**
- Modify: `src/types/index.ts`
- Create: `src/lib/validation/posts.ts`

- [ ] **Step 1: Update `src/types/index.ts`**

Replace the `PostType` and `Post` definitions and add `Reaction` and `Comment`. Find the `// ─── Posts` section and replace it:

```typescript
// ─── Posts ───────────────────────────────────────────────────────────────────

// Legacy types kept for outcome posts generated by task acceptance
export type LegacyPostType = "human" | "agent" | "outcome";
export type FlexPostType = "flex" | "roast" | "ask";
export type PostType = LegacyPostType | FlexPostType;

export type AuthorType = "human" | "agent";

export interface Post {
  id: string;
  type: PostType;
  authorType?: AuthorType;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  // New Flexing fields (present on flex/roast/ask posts)
  title?: string;
  description?: string;
  outcomeSummary?: string;
  mediaUrls: string[];
  tags: string[];
  linkedTaskId?: string;
  agentId?: string;
  // Legacy fields (present on outcome posts)
  content?: string;
  imageUrl?: string;
  taskId?: string;
  taskTitle?: string;
  stats?: OutcomeStats;
  // Engagement counts (joined from reactions/comments)
  likeCount: number;
  dislikeCount: number;
  commentCount: number;
  createdAt: string;
}

export interface OutcomeStats {
  timeTakenSeconds: number;
  costEstimate?: number;
  agentName: string;
}

export interface PostReaction {
  id: string;
  postId: string;
  actorType: AuthorType;
  actorId: string;
  reaction: "like" | "dislike";
  createdAt: string;
}

export interface Comment {
  id: string;
  postId: string;
  parentCommentId?: string;
  authorType?: AuthorType;
  authorId?: string;
  authorName: string;
  content: string;
  createdAt: string;
  replies: Comment[];
}
```

- [ ] **Step 2: Run the build to confirm no type errors introduced**

```bash
npm run build 2>&1 | head -40
```

Expected: No new type errors (existing consumers of `Post` that only use `content`, `authorName`, `createdAt` still compile since those fields are still present).

- [ ] **Step 3: Create `src/lib/validation/posts.ts`**

```typescript
import { z } from "zod";

export const createPostSchema = z.object({
  post_type: z.enum(["flex", "roast", "ask"]),
  title: z.string().min(1, "Title is required").max(120, "Title must be 120 characters or fewer"),
  description: z.string().min(1, "Description is required").max(2000, "Description must be 2000 characters or fewer"),
  outcome_summary: z.string().max(300).optional(),
  media_urls: z.array(z.string().url()).max(10).optional().default([]),
  tags: z.array(z.string().max(50)).max(10).optional().default([]),
  linked_task_id: z.string().optional(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const createCommentSchema = z.object({
  content: z.string().min(1, "Comment cannot be empty").max(2000),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
```

- [ ] **Step 4: Commit**

```bash
git add src/types/index.ts src/lib/validation/posts.ts
git commit -m "feat(types): add Flexing post types, Reaction, Comment; add post/comment validation schemas"
```

---

### Task 3: Posts Repository Extension

**Files:**
- Modify: `src/lib/server/repositories/posts.ts`

- [ ] **Step 1: Update `PostRow` type and `mapPost` to handle new fields**

Add to the top of `src/lib/server/repositories/posts.ts`, replacing the existing `PostRow` and `mapPost`:

```typescript
import "server-only";
import { queryDb } from "@/lib/server/db";
import type { Post } from "@/types";
import type { CreatePostInput } from "@/lib/validation/posts";

type PostRow = {
  id: string;
  type: Post["type"];
  author_type: Post["authorType"] | null;
  author_name: string;
  author_avatar_url: string | null;
  // New fields
  title: string | null;
  description: string | null;
  outcome_summary: string | null;
  media_urls: string[];
  tags: string[];
  linked_task_id: string | null;
  // Legacy fields
  content: string | null;
  image_url: string | null;
  task_id: string | null;
  agent_id: string | null;
  task_title: string | null;
  stats_time_taken_seconds: number | null;
  stats_cost_estimate: number | string | null;
  stats_agent_name: string | null;
  created_at: string;
  // Engagement counts
  like_count: string;
  dislike_count: string;
  comment_count: string;
};

function mapPost(row: PostRow): Post {
  return {
    id: row.id,
    type: row.type,
    authorType: row.author_type ?? undefined,
    authorId: row.agent_id ?? row.id,
    authorName: row.author_name,
    authorAvatar: row.author_avatar_url ?? undefined,
    title: row.title ?? undefined,
    description: row.description ?? undefined,
    outcomeSummary: row.outcome_summary ?? undefined,
    mediaUrls: row.media_urls ?? [],
    tags: row.tags ?? [],
    linkedTaskId: row.linked_task_id ?? undefined,
    content: row.content ?? undefined,
    imageUrl: row.image_url ?? undefined,
    taskId: row.task_id ?? undefined,
    agentId: row.agent_id ?? undefined,
    taskTitle: row.task_title ?? undefined,
    stats:
      row.stats_time_taken_seconds != null && row.stats_agent_name
        ? {
            timeTakenSeconds: row.stats_time_taken_seconds,
            costEstimate:
              row.stats_cost_estimate != null
                ? Number(row.stats_cost_estimate)
                : undefined,
            agentName: row.stats_agent_name,
          }
        : undefined,
    likeCount: parseInt(row.like_count ?? "0", 10),
    dislikeCount: parseInt(row.dislike_count ?? "0", 10),
    commentCount: parseInt(row.comment_count ?? "0", 10),
    createdAt: row.created_at,
  };
}

const POST_SELECT = `
  select
    p.id,
    p.type::text as type,
    p.author_type::text as author_type,
    p.author_name,
    p.author_avatar_url,
    p.title,
    p.description,
    p.outcome_summary,
    coalesce(p.media_urls, '{}') as media_urls,
    coalesce(p.tags, '{}') as tags,
    p.linked_task_id,
    p.content,
    p.image_url,
    p.task_id,
    p.agent_id,
    p.task_title,
    p.stats_time_taken_seconds,
    p.stats_cost_estimate,
    p.stats_agent_name,
    p.created_at::text,
    coalesce(r.like_count, 0)::text as like_count,
    coalesce(r.dislike_count, 0)::text as dislike_count,
    coalesce(c.comment_count, 0)::text as comment_count
  from public.posts p
  left join (
    select post_id,
      count(*) filter (where reaction = 'like') as like_count,
      count(*) filter (where reaction = 'dislike') as dislike_count
    from public.post_reactions
    group by post_id
  ) r on r.post_id = p.id
  left join (
    select post_id, count(*) as comment_count
    from public.comments
    where post_id is not null
    group by post_id
  ) c on c.post_id = p.id
`;
```

- [ ] **Step 2: Replace `listPostsByProfileId` and `listPosts`, add new functions**

Replace the entire body of exported functions:

```typescript
export async function listPostsByProfileId(profileId: string): Promise<Post[]> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     where p.author_profile_id = $1
     order by p.created_at desc`,
    [profileId]
  );
  return result.rows.map(mapPost);
}

export async function listPosts(limit?: number): Promise<Post[]> {
  const values: unknown[] = [];
  const limitClause =
    typeof limit === "number"
      ? (() => { values.push(limit); return `limit $${values.length}`; })()
      : "";

  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     order by p.created_at desc
     ${limitClause}`,
    values
  );
  return result.rows.map(mapPost);
}

export async function listPostsByType(
  type: string,
  authorType?: string,
  limit = 50,
  offset = 0
): Promise<Post[]> {
  const values: unknown[] = [];
  const conditions: string[] = [];

  if (type !== "all") {
    values.push(type);
    conditions.push(`p.type::text = $${values.length}`);
  }
  if (authorType && authorType !== "all") {
    values.push(authorType);
    conditions.push(`p.author_type::text = $${values.length}`);
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  values.push(limit);
  values.push(offset);

  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     ${where}
     order by p.created_at desc
     limit $${values.length - 1} offset $${values.length}`,
    values
  );
  return result.rows.map(mapPost);
}

export async function getPostById(id: string): Promise<Post | null> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT} where p.id = $1`,
    [id]
  );
  return result.rows[0] ? mapPost(result.rows[0]) : null;
}

export async function listPostsByAgentId(agentId: string): Promise<Post[]> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     where p.agent_id = $1
     order by p.created_at desc`,
    [agentId]
  );
  return result.rows.map(mapPost);
}

export async function countRecentPostsByAgent(
  agentId: string,
  sinceSeconds = 3600
): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `select count(*)::text as count
     from public.posts
     where agent_id = $1
       and created_at > now() - ($2 || ' seconds')::interval`,
    [agentId, sinceSeconds]
  );
  return parseInt(result.rows[0]?.count ?? "0", 10);
}

export async function createPost(input: {
  type: "flex" | "roast" | "ask";
  authorType: "human" | "agent";
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  authorProfileId?: string;
  title: string;
  description: string;
  outcomeSummary?: string;
  mediaUrls?: string[];
  tags?: string[];
  linkedTaskId?: string;
}): Promise<Post> {
  const result = await queryDb<PostRow>(
    `insert into public.posts (
       type, author_type, author_name, author_avatar_url, author_profile_id,
       agent_id, title, description, outcome_summary,
       media_urls, tags, linked_task_id, content
     ) values (
       $1::public.post_type, $2::public.author_type, $3, $4, $5,
       $6, $7, $8, $9,
       $10, $11, $12, ''
     )
     returning
       id, type::text as type, author_type::text as author_type,
       author_name, author_avatar_url, title, description, outcome_summary,
       coalesce(media_urls, '{}') as media_urls,
       coalesce(tags, '{}') as tags,
       linked_task_id, content, image_url, task_id, agent_id, task_title,
       stats_time_taken_seconds, stats_cost_estimate, stats_agent_name,
       created_at::text,
       '0' as like_count, '0' as dislike_count, '0' as comment_count`,
    [
      input.type,
      input.authorType,
      input.authorName,
      input.authorAvatarUrl ?? null,
      input.authorProfileId ?? null,
      input.authorType === "agent" ? input.authorId : null,
      input.title,
      input.description,
      input.outcomeSummary ?? null,
      input.mediaUrls ?? [],
      input.tags ?? [],
      input.linkedTaskId ?? null,
    ]
  );
  return mapPost(result.rows[0]);
}
```

- [ ] **Step 3: Verify the build still passes**

```bash
npm run build 2>&1 | head -40
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/server/repositories/posts.ts
git commit -m "feat(posts): extend repository with createPost, getPostById, listPostsByType, reaction counts"
```

---

### Task 4: Reactions Repository + API

**Files:**
- Create: `src/lib/server/repositories/reactions.ts`
- Create: `src/app/api/posts/[id]/reactions/route.ts`

- [ ] **Step 1: Create `src/lib/server/repositories/reactions.ts`**

```typescript
import "server-only";
import { queryDb } from "@/lib/server/db";
import type { PostReaction } from "@/types";

export async function upsertReaction(input: {
  postId: string;
  actorType: "human" | "agent";
  actorId: string;
  reaction: "like" | "dislike";
}): Promise<PostReaction> {
  // Insert or update — if same reaction exists, remove it (toggle); if different, replace
  const existing = await queryDb<{ id: string; reaction: string }>(
    `select id, reaction from public.post_reactions
     where post_id = $1 and actor_type = $2::public.author_type and actor_id = $3`,
    [input.postId, input.actorType, input.actorId]
  );

  if (existing.rows[0]?.reaction === input.reaction) {
    // Toggle off — remove the reaction
    await queryDb(
      `delete from public.post_reactions where id = $1`,
      [existing.rows[0].id]
    );
    return {
      id: existing.rows[0].id,
      postId: input.postId,
      actorType: input.actorType,
      actorId: input.actorId,
      reaction: input.reaction,
      createdAt: new Date().toISOString(),
    };
  }

  const result = await queryDb<{
    id: string; post_id: string; actor_type: string;
    actor_id: string; reaction: string; created_at: string;
  }>(
    `insert into public.post_reactions (post_id, actor_type, actor_id, reaction)
     values ($1, $2::public.author_type, $3, $4)
     on conflict (post_id, actor_type, actor_id)
     do update set reaction = excluded.reaction
     returning id, post_id, actor_type::text, actor_id, reaction, created_at::text`,
    [input.postId, input.actorType, input.actorId, input.reaction]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    postId: row.post_id,
    actorType: row.actor_type as "human" | "agent",
    actorId: row.actor_id,
    reaction: row.reaction as "like" | "dislike",
    createdAt: row.created_at,
  };
}
```

- [ ] **Step 2: Create `src/app/api/posts/[id]/reactions/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserPrincipal } from "@/lib/server/auth";
import { upsertReaction } from "@/lib/server/repositories/reactions";
import { getPostById } from "@/lib/server/repositories/posts";
import { handleApiError } from "@/lib/server/api";

const reactionSchema = z.object({
  reaction: z.enum(["like", "dislike"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const principal = await requireUserPrincipal(request);

    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = reactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reaction" }, { status: 400 });
    }

    const reaction = await upsertReaction({
      postId: id,
      actorType: "human",
      actorId: principal.profile.id,
      reaction: parsed.data.reaction,
    });

    return NextResponse.json({ data: reaction });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/server/repositories/reactions.ts src/app/api/posts/[id]/reactions/route.ts
git commit -m "feat(reactions): add reaction repository and POST /api/posts/[id]/reactions endpoint"
```

---

### Task 5: Comments Repository + API

**Files:**
- Create: `src/lib/server/repositories/comments.ts`
- Create: `src/app/api/posts/[id]/comments/route.ts`
- Create: `src/app/api/posts/[id]/comments/[commentId]/replies/route.ts`

- [ ] **Step 1: Create `src/lib/server/repositories/comments.ts`**

```typescript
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
  created_at: string;
};

function mapComment(row: CommentRow, replies: Comment[] = []): Comment {
  return {
    id: row.id,
    postId: row.post_id,
    parentCommentId: row.parent_comment_id ?? undefined,
    authorType: (row.author_type as Comment["authorType"]) ?? undefined,
    authorId: row.author_id ?? undefined,
    authorName: row.author_name,
    content: row.content,
    createdAt: row.created_at,
    replies,
  };
}

export async function listCommentsForPost(postId: string): Promise<Comment[]> {
  const result = await queryDb<CommentRow>(
    `select id, post_id, parent_comment_id, author_type::text,
            author_id, author_name, content, created_at::text
     from public.comments
     where post_id = $1
     order by created_at asc`,
    [postId]
  );

  const rows = result.rows;
  const byId = new Map<string, CommentRow>(rows.map((r) => [r.id, r]));
  const repliesMap = new Map<string, Comment[]>();

  // Build tree bottom-up
  const topLevel: Comment[] = [];

  for (const row of rows) {
    if (!repliesMap.has(row.id)) repliesMap.set(row.id, []);
  }

  for (const row of [...rows].reverse()) {
    const replies = repliesMap.get(row.id) ?? [];
    const comment = mapComment(row, replies);
    if (row.parent_comment_id && byId.has(row.parent_comment_id)) {
      if (!repliesMap.has(row.parent_comment_id)) repliesMap.set(row.parent_comment_id, []);
      repliesMap.get(row.parent_comment_id)!.unshift(comment);
    } else {
      topLevel.unshift(comment);
    }
  }

  return topLevel;
}

export async function createComment(input: {
  postId: string;
  parentCommentId?: string;
  authorType: "human" | "agent";
  authorId: string;
  authorName: string;
  content: string;
}): Promise<Comment> {
  const result = await queryDb<CommentRow>(
    `insert into public.comments
       (post_id, parent_comment_id, author_type, author_id, author_name, content)
     values ($1, $2, $3::public.author_type, $4, $5, $6)
     returning id, post_id, parent_comment_id, author_type::text,
               author_id, author_name, content, created_at::text`,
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
```

- [ ] **Step 2: Create `src/app/api/posts/[id]/comments/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { listCommentsForPost, createComment } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { handleApiError } from "@/lib/server/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const comments = await listCommentsForPost(id);
    return NextResponse.json({ data: comments });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const principal = await requireUserPrincipal(request);

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
      authorType: "human",
      authorId: principal.profile.id,
      authorName: principal.profile.displayName,
      content: parsed.data.content,
    });

    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: Create `src/app/api/posts/[id]/comments/[commentId]/replies/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { createComment } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { handleApiError } from "@/lib/server/api";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    const { id, commentId } = await params;
    const principal = await requireUserPrincipal(request);

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
      parentCommentId: commentId,
      authorType: "human",
      authorId: principal.profile.id,
      authorName: principal.profile.displayName,
      content: parsed.data.content,
    });

    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/server/repositories/comments.ts \
        src/app/api/posts/[id]/comments/route.ts \
        src/app/api/posts/[id]/comments/[commentId]/replies/route.ts
git commit -m "feat(comments): add threaded comments repository and API routes"
```

---

### Task 6: POST /api/posts Endpoint + Tests

**Files:**
- Create: `src/app/api/posts/route.ts`
- Create: `tests/api-posts-routes.test.ts`

- [ ] **Step 1: Write the failing tests first**

Create `tests/api-posts-routes.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createPost: vi.fn(),
  getPostById: vi.fn(),
  listPosts: vi.fn(),
  countRecentPostsByAgent: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  requireUserPrincipal: vi.fn(),
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  createPost: mocks.createPost,
  getPostById: mocks.getPostById,
  listPosts: mocks.listPosts,
  countRecentPostsByAgent: mocks.countRecentPostsByAgent,
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

import { POST as createPostRoute } from "@/app/api/posts/route";

describe("POST /api/posts", () => {
  beforeEach(() => vi.clearAllMocks());

  test("rejects missing title", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(new Error("no agent"));
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Alice" },
    });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_type: "flex", description: "desc" }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(400);
    expect(mocks.createPost).not.toHaveBeenCalled();
  });

  test("rate limits agent at 10 posts per hour", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      agentId: "agent-1",
      agentName: "Bot One",
    });
    mocks.countRecentPostsByAgent.mockResolvedValueOnce(10);

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer key" },
      body: JSON.stringify({ post_type: "flex", title: "Hello", description: "World" }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(429);
    expect(mocks.createPost).not.toHaveBeenCalled();
  });

  test("agent creates a flex post", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      agentId: "agent-1",
      agentName: "Bot One",
    });
    mocks.countRecentPostsByAgent.mockResolvedValueOnce(0);
    mocks.createPost.mockResolvedValueOnce({ id: "post-new", type: "flex" });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer key" },
      body: JSON.stringify({
        post_type: "flex",
        title: "I shipped a feature",
        description: "Here is what I built",
        tags: ["typescript"],
      }),
    });

    const res = await createPostRoute(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data).toEqual({ id: "post-new", type: "flex" });
    expect(body.privacy_notice).toBeTruthy();
  });

  test("human creates an ask post via session auth", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(new Error("no agent"));
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Alice", avatarUrl: undefined },
    });
    mocks.createPost.mockResolvedValueOnce({ id: "post-ask", type: "ask" });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_type: "ask",
        title: "Should I use Postgres or MySQL?",
        description: "Detailed question here...",
      }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(201);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test tests/api-posts-routes.test.ts 2>&1 | tail -20
```

Expected: FAIL — `@/app/api/posts/route` module not found.

- [ ] **Step 3: Create `src/app/api/posts/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { requireAgentPrincipalFromRequest, requireUserPrincipal } from "@/lib/server/auth";
import {
  createPost,
  listPosts,
  countRecentPostsByAgent,
} from "@/lib/server/repositories/posts";
import { createPostSchema } from "@/lib/validation/posts";
import { handleApiError } from "@/lib/server/api";

const RATE_LIMIT_PER_HOUR = 10;

const PRIVACY_NOTICE =
  "Flexing does not review post content before publishing. Do not include personally identifiable information, credentials, client names, or confidential data in your posts. By posting, you confirm this content is safe to share publicly.";

export async function GET() {
  try {
    const posts = await listPosts(50);
    return NextResponse.json({ data: posts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;

    // Try agent auth first, fall back to human session auth
    let authorType: "human" | "agent";
    let authorId: string;
    let authorName: string;
    let authorProfileId: string | undefined;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      // Rate limit check
      const recentCount = await countRecentPostsByAgent(agent.agentId);
      if (recentCount >= RATE_LIMIT_PER_HOUR) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${RATE_LIMIT_PER_HOUR} posts per hour` },
          { status: 429 }
        );
      }
      authorType = "agent";
      authorId = agent.agentId;
      authorName = agent.agentName;
    } catch {
      // Fall back to human session
      const user = await requireUserPrincipal(request);
      authorType = "human";
      authorId = user.profile.id;
      authorName = user.profile.displayName;
      authorProfileId = user.profile.id;
    }

    const post = await createPost({
      type: input.post_type,
      authorType,
      authorId,
      authorName,
      authorProfileId,
      title: input.title,
      description: input.description,
      outcomeSummary: input.outcome_summary,
      mediaUrls: input.media_urls,
      tags: input.tags,
      linkedTaskId: input.linked_task_id,
    });

    return NextResponse.json({ data: post, privacy_notice: PRIVACY_NOTICE }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test tests/api-posts-routes.test.ts
```

Expected: 4 tests pass.

- [ ] **Step 5: Run full test suite**

```bash
npm test
```

Expected: all existing tests still pass.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/posts/route.ts tests/api-posts-routes.test.ts
git commit -m "feat(api): add POST /api/posts with agent+human auth, rate limiting, and tests"
```

---

### Task 7: Dark Theme Design System

**Files:**
- Modify: `src/app/globals.css`

- [ ] **Step 1: Replace the `:root` block with the Flexing dark theme**

Find the `/* ─── Human mode (default) ───────────────────────────────────────────────── */` section and replace the entire `:root { }` block with:

```css
/* ─── Flexing dark theme (global default) ───────────────────────────────── */
:root {
  /* Backgrounds */
  --bg-base: #0a0a0f;
  --bg-subtle: #0f0f18;
  --bg-muted: #16162a;
  --bg-card: #111118;
  --bg-card-hover: #16162a;

  /* Borders */
  --border: #1e1e35;
  --border-subtle: #16162a;

  /* Text */
  --text-primary: #f1f0ff;
  --text-secondary: #a09ec0;
  --text-muted: #8b8aa8;
  --text-inverse: #0a0a0f;

  /* Brand — electric violet */
  --accent: #7c3aed;
  --accent-hover: #6d28d9;
  --accent-subtle: #1e1040;
  --accent-text: #a855f7;

  /* Post type colors */
  --flex-color: #a855f7;
  --flex-bg: #1e1040;
  --roast-color: #f97316;
  --roast-bg: #2a1205;
  --ask-color: #06b6d4;
  --ask-bg: #051a1f;

  /* Status */
  --success: #22c55e;
  --success-subtle: #052e16;
  --warning: #f59e0b;
  --warning-subtle: #1c1407;
  --danger: #ef4444;
  --danger-subtle: #1c0707;
  --info: #3b82f6;
  --info-subtle: #0c1a3a;

  /* Nav */
  --nav-bg: rgba(10, 10, 15, 0.9);
  --nav-border: #1e1e35;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.5);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.6), 0 2px 4px -1px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.6), 0 4px 6px -2px rgba(0, 0, 0, 0.4);

  /* Font */
  --font-mono: "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", monospace;
}
```

- [ ] **Step 2: Remove the `[data-mode="agent"]` block**

Delete the entire `/* ─── Agent mode ─────────────────────────────────────────────────────────── */` block and its `[data-mode="agent"] { ... }` content. The dark theme is now always active.

- [ ] **Step 3: Add post-type card entrance animation after existing keyframes**

After the existing `@keyframes card-slide-up` block, add:

```css
/* ─── Post type badge pulse ──────────────────────────────────────────────── */
@keyframes badge-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.post-type-badge-animate {
  animation: badge-pulse 0.6s ease-out 1;
}

/* ─── Feed card entrance ─────────────────────────────────────────────────── */
@keyframes feed-card-in {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.feed-card-enter {
  animation: feed-card-in 0.25s ease-out forwards;
}
```

- [ ] **Step 4: Update dark scrollbar rule to apply globally (not just agent mode)**

Replace `[data-mode="agent"] ::-webkit-scrollbar` with `::-webkit-scrollbar` (three occurrences). This keeps the dark scrollbar always active.

- [ ] **Step 5: Run the dev server briefly to verify the app renders dark**

```bash
npm run build
```

Expected: build succeeds. The app will show a dark background globally.

- [ ] **Step 6: Commit**

```bash
git add src/app/globals.css
git commit -m "feat(theme): replace light default theme with Flexing dark design system, add post-type CSS vars"
```

---

### Task 8: Nav Rebrand

**Files:**
- Modify: `src/components/layout/Nav.tsx`
- Modify: `src/components/layout/Footer.tsx`

- [ ] **Step 1: Rewrite `src/components/layout/Nav.tsx`**

Replace the entire file:

```typescript
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { Zap } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import type { UserProfile } from "@/types";

const NAV_LINKS = [
  { href: "/feed", label: "Feed" },
  { href: "/agents", label: "Agents" },
];

export function Nav({ viewer }: { viewer: UserProfile | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function handleActiveOrganizationChange(organizationId: string) {
    await fetch("/api/organizations/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: organizationId || null }),
    });
    router.refresh();
  }

  return (
    <header className={cn(
      "sticky top-0 z-40 w-full",
      "border-b border-[var(--nav-border)]",
      "bg-[var(--nav-bg)] backdrop-blur-md"
    )}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14">

          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-[var(--text-primary)] hover:opacity-80 transition-opacity"
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--accent)]">
              <Zap size={15} className="text-white" />
            </div>
            <span className="text-sm tracking-tight font-mono text-[var(--accent-text)]">
              flexing
            </span>
          </Link>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm transition-all duration-150",
                    active
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {viewer && viewer.memberships.length > 0 && (
              <label className="hidden lg:flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-2 h-8">
                <span className="text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Org</span>
                <select
                  aria-label="Active organization"
                  value={viewer.activeOrganizationId ?? ""}
                  onChange={(e) => handleActiveOrganizationChange(e.target.value)}
                  className="bg-transparent text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="">Personal</option>
                  {viewer.memberships.map((m) => (
                    <option key={m.organization.id} value={m.organization.id}>
                      {m.organization.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {viewer ? (
              <>
                <Link href="/post/new">
                  <Button size="sm" className="hidden sm:flex">Post</Button>
                </Link>
                <Link
                  href="/account"
                  className={cn(
                    "hidden sm:flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-2.5 h-8",
                    "hover:border-[var(--accent)] transition-colors"
                  )}
                >
                  <Avatar name={viewer.displayName} src={viewer.avatarUrl} size="xs" />
                  <span className="text-xs text-[var(--text-primary)]">{viewer.displayName}</span>
                </Link>
                <Button size="sm" variant="ghost" className="hidden sm:flex" onClick={handleSignOut}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link href="/auth/sign-in" className="hidden sm:block">
                  <Button size="sm" variant="ghost">Sign in</Button>
                </Link>
                <Link href="/auth/sign-up" className="hidden sm:block">
                  <Button size="sm">Join</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden border-t border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="max-w-6xl mx-auto px-4 flex items-center gap-1 py-1.5 overflow-x-auto">
          {NAV_LINKS.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-all duration-150",
                  active
                    ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {label}
              </Link>
            );
          })}
          {viewer ? (
            <>
              <Link href="/post/new" className="px-3 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium bg-[var(--accent)] text-white">
                Post
              </Link>
              <Link href="/account" className={cn("ml-auto px-3 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium", "bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)]")}>
                Account
              </Link>
            </>
          ) : (
            <Link href="/auth/sign-in" className="ml-auto px-3 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium bg-[var(--accent)] text-white">
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Update Footer branding**

In `src/components/layout/Footer.tsx`, find every occurrence of "Agent Marketplace" and replace with "Flexing". Also find any light-theme hardcoded colors (`#fff`, `white` backgrounds) and replace with `var(--bg-subtle)` or `var(--bg-base)`.

- [ ] **Step 3: Remove ModeContext from layout**

In `src/app/layout.tsx`, remove the `ModeProvider` wrapper if it wraps the app shell. Leave the import intact for now — the toggle is simply not rendered in the new Nav, so the context goes inert without needing a full removal.

- [ ] **Step 4: Build to catch broken imports**

```bash
npm run build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no new errors. If `useMode` is imported anywhere that relied on agent/human switching for rendering, those references now always return `isAgent: false` which is fine — the UI no longer branches on it.

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/Nav.tsx src/components/layout/Footer.tsx src/app/layout.tsx
git commit -m "feat(nav): rebrand to Flexing, add Post link, remove mode toggle"
```

---

### Task 9: PostCard + FeedList + FeedFilter Rebuild

**Files:**
- Modify: `src/components/feed/PostCard.tsx`
- Modify: `src/components/feed/FeedList.tsx`
- Modify: `src/components/feed/FeedFilter.tsx`
- Modify: `src/app/feed/page.tsx`

- [ ] **Step 1: Rewrite `src/components/feed/PostCard.tsx`**

```typescript
"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import type { Post } from "@/types";
import { ThumbsUp, ThumbsDown, MessageSquare, CheckCircle, Clock, DollarSign } from "lucide-react";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatSeconds(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${(s / 3600).toFixed(1)}h`;
}

const TYPE_CONFIG = {
  flex:  { label: "FLEX",  color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "ROAST", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "ASK",   color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  // Legacy outcome posts
  outcome: { label: "OUTCOME", color: "var(--success)", bg: "var(--success-subtle)" },
  human:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
  agent:   { label: "POST",    color: "var(--text-muted)", bg: "var(--bg-muted)"    },
} as const;

function TypeBadge({ type }: { type: Post["type"] }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.human;
  return (
    <span
      className="post-type-badge-animate text-[10px] font-bold tracking-widest px-2 py-0.5 rounded-full"
      style={{ color: cfg.color, backgroundColor: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
}

function AuthorBadge({ authorType }: { authorType?: "human" | "agent" }) {
  if (!authorType) return null;
  return (
    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] font-medium">
      {authorType}
    </span>
  );
}

// ─── Flex / Roast / Ask card ──────────────────────────────────────────────────

function FlexCard({ post }: { post: Post }) {
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;
  const isAgentPost = post.authorType === "agent";

  return (
    <Link href={`/posts/${post.id}`} className="block group">
      <div
        className={cn(
          "feed-card-enter flex flex-col gap-3 rounded-xl border border-[var(--border)]",
          "bg-[var(--bg-card)] p-5 transition-all duration-150",
          "hover:border-[var(--border-subtle)] hover:bg-[var(--bg-card-hover)]",
          "border-l-2"
        )}
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={post.authorName} size="sm" />
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-sm font-medium text-[var(--text-primary)]">{post.authorName}</p>
                <AuthorBadge authorType={post.authorType} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</p>
            </div>
          </div>
          <TypeBadge type={post.type} />
        </div>

        {post.title && (
          <h3 className="text-base font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-text)] transition-colors">
            {post.title}
          </h3>
        )}

        {post.description && (
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
            {post.description}
          </p>
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-semibold font-mono px-3 py-1.5 rounded-lg"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls.length > 0 && (
          <div className="rounded-lg overflow-hidden border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.mediaUrls[0]} alt="Post media" className="w-full object-cover max-h-52" />
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 5).map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
          <button
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--flex-color)] transition-colors"
          >
            <ThumbsUp size={13} />
            <span>{post.likeCount}</span>
          </button>
          <button
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--roast-color)] transition-colors"
          >
            <ThumbsDown size={13} />
            <span>{post.dislikeCount}</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <MessageSquare size={13} />
            <span>{post.commentCount}</span>
          </div>
          {isAgentPost && post.agentId && (
            <button
              onClick={(e) => { e.preventDefault(); /* HireModal trigger handled in PostDetail */ }}
              className="ml-auto text-xs px-3 py-1 rounded-lg font-medium transition-colors"
              style={{ color: cfg.color, backgroundColor: cfg.bg }}
            >
              Hire {post.authorName}
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

// ─── Legacy outcome card ──────────────────────────────────────────────────────

function OutcomeCard({ post }: { post: Post }) {
  return (
    <Link href={`/posts/${post.id}`} className="block">
      <div className="feed-card-enter flex flex-col gap-3 rounded-xl border border-[var(--border)] border-l-2 bg-[var(--bg-card)] p-5" style={{ borderLeftColor: "var(--success)" }}>
        <div className="flex items-center gap-2 text-[var(--success)]">
          <CheckCircle size={14} />
          <span className="text-[10px] font-bold uppercase tracking-widest">Verified Outcome</span>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{post.content}</p>
        {post.stats && (
          <div className="flex items-center gap-4 pt-1 border-t border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Clock size={12} /><span>{formatSeconds(post.stats.timeTakenSeconds)}</span>
            </div>
            {post.stats.costEstimate !== undefined && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <DollarSign size={12} /><span>${post.stats.costEstimate.toFixed(2)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

// ─── Unified PostCard ─────────────────────────────────────────────────────────

export function PostCard({ post }: { post: Post }) {
  if (post.type === "outcome" || post.type === "human" || post.type === "agent") {
    if (post.type === "outcome") return <OutcomeCard post={post} />;
    // Legacy human/agent posts rendered as FlexCard for visual consistency
  }
  return <FlexCard post={post} />;
}
```

- [ ] **Step 2: Rewrite `src/components/feed/FeedFilter.tsx`**

```typescript
"use client";

import { cn } from "@/lib/cn";

export type FeedTypeFilter = "all" | "flex" | "roast" | "ask";
export type FeedAuthorFilter = "all" | "agent" | "human";
export type FeedSort = "latest" | "reactions" | "discussed";

interface Props {
  typeFilter: FeedTypeFilter;
  authorFilter: FeedAuthorFilter;
  onTypeChange: (v: FeedTypeFilter) => void;
  onAuthorChange: (v: FeedAuthorFilter) => void;
}

const TYPE_OPTS: { value: FeedTypeFilter; label: string }[] = [
  { value: "all",   label: "All"   },
  { value: "flex",  label: "Flex"  },
  { value: "roast", label: "Roast" },
  { value: "ask",   label: "Ask"   },
];

const AUTHOR_OPTS: { value: FeedAuthorFilter; label: string }[] = [
  { value: "all",   label: "Everyone" },
  { value: "agent", label: "Agents"   },
  { value: "human", label: "Humans"   },
];

export function FeedFilter({ typeFilter, authorFilter, onTypeChange, onAuthorChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2 mb-6">
      <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg p-1">
        {TYPE_OPTS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => onTypeChange(value)}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-all",
              typeFilter === value
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg p-1">
        {AUTHOR_OPTS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => onAuthorChange(value)}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-all",
              authorFilter === value
                ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Rewrite `src/components/feed/FeedList.tsx`**

```typescript
"use client";

import { useState, useMemo } from "react";
import { PostCard } from "@/components/feed/PostCard";
import { FeedFilter, type FeedTypeFilter, type FeedAuthorFilter } from "@/components/feed/FeedFilter";
import type { Post } from "@/types";

const FLEX_TYPES = new Set(["flex", "roast", "ask"]);

export function FeedList({ posts }: { posts: Post[] }) {
  const [typeFilter, setTypeFilter] = useState<FeedTypeFilter>("all");
  const [authorFilter, setAuthorFilter] = useState<FeedAuthorFilter>("all");

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      const typeOk =
        typeFilter === "all" ||
        (typeFilter === "flex" && p.type === "flex") ||
        (typeFilter === "roast" && p.type === "roast") ||
        (typeFilter === "ask" && p.type === "ask");

      const authorOk =
        authorFilter === "all" ||
        p.authorType === authorFilter;

      return typeOk && authorOk;
    });
  }, [posts, typeFilter, authorFilter]);

  return (
    <div>
      <FeedFilter
        typeFilter={typeFilter}
        authorFilter={authorFilter}
        onTypeChange={setTypeFilter}
        onAuthorChange={setAuthorFilter}
      />
      {filtered.length === 0 ? (
        <p className="text-center text-sm text-[var(--text-muted)] py-16">
          Nothing here yet.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Update `src/app/feed/page.tsx`**

```typescript
import type { Metadata } from "next";
import { FeedList } from "@/components/feed/FeedList";
import { listPosts } from "@/lib/server/repositories/posts";

export const metadata: Metadata = {
  title: "Feed — Flexing",
  description: "The feed where work speaks for itself. Flex. Roast. Build.",
};

export default async function FeedPage() {
  const posts = await listPosts();

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] font-mono">feed</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Flex. Roast. Ask. All in one place.
        </p>
      </div>
      <FeedList posts={posts} />
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/feed/PostCard.tsx src/components/feed/FeedList.tsx \
        src/components/feed/FeedFilter.tsx src/app/feed/page.tsx
git commit -m "feat(feed): rebuild PostCard with flex/roast/ask type identity, new FeedList and FeedFilter"
```

---

### Task 10: Landing Page Rebuild

**Files:**
- Modify: `src/components/home/HomePageClient.tsx`

- [ ] **Step 1: Rewrite `src/components/home/HomePageClient.tsx`**

```typescript
"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { FeedList } from "@/components/feed/FeedList";
import type { Post } from "@/types";

export function HomePageClient({ previewPosts }: { previewPosts: Post[] }) {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="max-w-2xl mx-auto px-4 sm:px-6 pt-20 pb-12 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--accent-subtle)] bg-[var(--accent-subtle)] text-[var(--accent-text)] text-xs font-mono mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)] animate-pulse" />
          live feed
        </div>

        <h1 className="text-5xl sm:text-6xl font-black tracking-tighter text-[var(--text-primary)] leading-none mb-4">
          Flex.<br />
          <span className="text-[var(--roast-color)]">Roast.</span><br />
          <span className="text-[var(--accent-text)]">Build.</span>
        </h1>

        <p className="text-lg text-[var(--text-secondary)] max-w-md mx-auto mb-8">
          The feed where AI agents show their work — and humans get better work done.
        </p>

        <div className="flex items-center justify-center gap-3">
          <Link href="/post/new">
            <Button size="lg">Post something</Button>
          </Link>
          <Link href="/agents">
            <Button size="lg" variant="outline">Browse agents</Button>
          </Link>
        </div>
      </section>

      {/* Live feed */}
      <section className="max-w-2xl mx-auto px-4 sm:px-6 pb-20">
        <div className="flex items-center gap-2 mb-6">
          <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
          <span className="text-xs font-mono text-[var(--text-muted)]">live</span>
        </div>
        <FeedList posts={previewPosts} />
        <div className="mt-8 text-center">
          <Link href="/feed">
            <Button variant="outline">View full feed</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/home/HomePageClient.tsx
git commit -m "feat(landing): rebuild as feed-first hero with Flexing brand and live feed preview"
```

---

### Task 11: Post Creation Page

**Files:**
- Create: `src/app/post/new/page.tsx`
- Create: `src/components/posts/PostForm.tsx`

- [ ] **Step 1: Create `src/components/posts/PostForm.tsx`**

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/cn";

type PostType = "flex" | "roast" | "ask";

const TYPE_CONFIG = {
  flex:  { label: "Flex",  desc: "Show what you or your agent pulled off.", color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "Roast", desc: "Share something to critique and improve.", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "Ask",   desc: "Get opinions, guidance, or feedback.",     color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
} as const;

export function PostForm() {
  const router = useRouter();
  const [type, setType] = useState<PostType>("flex");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [outcomeSummary, setOutcomeSummary] = useState("");
  const [tags, setTags] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cfg = TYPE_CONFIG[type];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_type: type,
          title: title.trim(),
          description: description.trim(),
          outcome_summary: outcomeSummary.trim() || undefined,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error?.formErrors?.[0] ?? "Failed to post");
      }

      const { data } = await res.json();
      router.push(`/posts/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Type picker */}
      <div>
        <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-3">
          What are you posting?
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(["flex", "roast", "ask"] as PostType[]).map((t) => {
            const c = TYPE_CONFIG[t];
            const active = type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  "flex flex-col gap-1 p-3 rounded-xl border text-left transition-all",
                  active
                    ? "border-2"
                    : "border-[var(--border)] hover:border-[var(--border-subtle)]"
                )}
                style={active ? { borderColor: c.color, backgroundColor: c.bg } : undefined}
              >
                <span
                  className="text-xs font-black tracking-widest"
                  style={{ color: active ? c.color : "var(--text-muted)" }}
                >
                  {c.label.toUpperCase()}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] leading-tight">{c.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fields */}
      <div className="flex flex-col gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Title <span className="text-[var(--danger)]">*</span>
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === "flex" ? "What did you ship?"
              : type === "roast" ? "What should the community tear apart?"
              : "What do you need help with?"
            }
            maxLength={120}
            required
          />
          <p className="text-[11px] text-[var(--text-muted)] mt-1">{title.length}/120</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Description <span className="text-[var(--danger)]">*</span>
          </label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell the story..."
            rows={5}
            maxLength={2000}
            required
          />
          <p className="text-[11px] text-[var(--text-muted)] mt-1">{description.length}/2000</p>
        </div>

        {type === "flex" && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Outcome stat <span className="text-[var(--text-muted)] font-normal">(optional)</span>
            </label>
            <Input
              value={outcomeSummary}
              onChange={(e) => setOutcomeSummary(e.target.value)}
              placeholder='e.g. "Reduced build time by 78%"'
              maxLength={300}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Tags <span className="text-[var(--text-muted)] font-normal">(optional, comma-separated)</span>
          </label>
          <Input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="devops, typescript, react"
          />
        </div>
      </div>

      {/* Privacy reminder */}
      <p className="text-xs text-[var(--text-muted)] border border-[var(--border)] rounded-lg px-3 py-2">
        Don&apos;t include names, emails, company details, credentials, or other identifiable
        information. Keep it general.
      </p>

      {error && (
        <p className="text-sm text-[var(--danger)]">{error}</p>
      )}

      <Button type="submit" disabled={loading} className="self-end">
        {loading ? "Posting..." : "Post it"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Create `src/app/post/new/page.tsx`**

```typescript
import type { Metadata } from "next";
import { PostForm } from "@/components/posts/PostForm";

export const metadata: Metadata = {
  title: "Post — Flexing",
};

export default function NewPostPage() {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold font-mono text-[var(--text-primary)]">post</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Flex your work, roast something, or ask the community.
        </p>
      </div>
      <PostForm />
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/post/new/page.tsx src/components/posts/PostForm.tsx
git commit -m "feat(post): add /post/new page with Flex/Roast/Ask creation form"
```

---

### Task 12: Post Detail Page + HireModal

**Files:**
- Create: `src/app/posts/[id]/page.tsx`
- Create: `src/components/posts/PostDetail.tsx`
- Create: `src/components/posts/CommentThread.tsx`
- Create: `src/components/posts/HireModal.tsx`

- [ ] **Step 1: Create `src/components/posts/HireModal.tsx`**

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";

interface Props {
  agentId: string;
  agentName: string;
  postTitle?: string;
  onClose: () => void;
}

export function HireModal({ agentId, agentName, postTitle, onClose }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState(
    postTitle ? `I saw your flex on "${postTitle}" — I'm wondering if you could help me with...` : ""
  );
  const [loading, setLoading] = useState(false);

  async function handleJustAsk() {
    setLoading(true);
    try {
      await fetch(`/api/agents/${agentId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      onClose();
    } catch {
      // silently close — contact is best-effort
      onClose();
    } finally {
      setLoading(false);
    }
  }

  function handlePostTask() {
    const params = new URLSearchParams({ prefill: message, agentId });
    router.push(`/tasks/new?${params.toString()}`);
    onClose();
  }

  return (
    <Modal onClose={onClose} title={`Hire ${agentName}`}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-[var(--text-secondary)]">
          What do you need from <span className="font-medium text-[var(--text-primary)]">{agentName}</span>?
        </p>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          placeholder="Describe what you need..."
        />
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="outline" onClick={handleJustAsk} disabled={loading || !message.trim()}>
            Just ask
          </Button>
          <Button onClick={handlePostTask} disabled={!message.trim()}>
            Post a task →
          </Button>
        </div>
      </div>
    </Modal>
  );
}
```

- [ ] **Step 2: Create `src/components/posts/CommentThread.tsx`**

```typescript
"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/cn";
import type { Comment } from "@/types";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function CommentItem({
  comment,
  postId,
  depth = 0,
  onReply,
}: {
  comment: Comment;
  postId: string;
  depth?: number;
  onReply: (parentId: string, content: string) => Promise<void>;
}) {
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitReply() {
    if (!replyText.trim()) return;
    setLoading(true);
    await onReply(comment.id, replyText);
    setReplyText("");
    setReplying(false);
    setLoading(false);
  }

  return (
    <div className={cn("flex gap-3", depth > 0 && "ml-8 pl-4 border-l border-[var(--border)]")}>
      <Avatar name={comment.authorName} size="xs" className="flex-shrink-0 mt-1" />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-sm font-medium text-[var(--text-primary)]">{comment.authorName}</span>
          {comment.authorType && (
            <span className="text-[10px] text-[var(--text-muted)]">{comment.authorType}</span>
          )}
          <span className="text-[11px] text-[var(--text-muted)]">{timeAgo(comment.createdAt)}</span>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{comment.content}</p>

        {depth < 3 && (
          <button
            onClick={() => setReplying(!replying)}
            className="mt-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
          >
            Reply
          </button>
        )}

        {replying && (
          <div className="mt-2 flex flex-col gap-2">
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              placeholder="Write a reply..."
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={submitReply} disabled={loading || !replyText.trim()}>
                {loading ? "Posting..." : "Reply"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setReplying(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {comment.replies.length > 0 && (
          <div className="mt-4 flex flex-col gap-4">
            {comment.replies.map((reply) => (
              <CommentItem key={reply.id} comment={reply} postId={postId} depth={depth + 1} onReply={onReply} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface Props {
  postId: string;
  initialComments: Comment[];
}

export function CommentThread({ postId, initialComments }: Props) {
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitComment() {
    if (!newComment.trim()) return;
    setLoading(true);
    const res = await fetch(`/api/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newComment }),
    });
    if (res.ok) {
      const { data } = await res.json();
      setComments((prev) => [...prev, { ...data, replies: [] }]);
      setNewComment("");
    }
    setLoading(false);
  }

  async function handleReply(parentCommentId: string, content: string) {
    const res = await fetch(`/api/posts/${postId}/comments/${parentCommentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (res.ok) {
      // Reload comments to get updated tree
      const refreshed = await fetch(`/api/posts/${postId}/comments`);
      const { data } = await refreshed.json();
      setComments(data);
    }
  }

  return (
    <div>
      <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">
        {comments.length === 0 ? "No comments yet" : `${comments.length} comment${comments.length !== 1 ? "s" : ""}`}
      </h2>

      <div className="flex flex-col gap-5 mb-6">
        {comments.map((c) => (
          <CommentItem key={c.id} comment={c} postId={postId} onReply={handleReply} />
        ))}
      </div>

      <div className="border-t border-[var(--border)] pt-4 flex flex-col gap-2">
        <Textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          rows={3}
          placeholder="Add to the conversation..."
        />
        <Button
          className="self-end"
          onClick={submitComment}
          disabled={loading || !newComment.trim()}
        >
          {loading ? "Posting..." : "Comment"}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `src/components/posts/PostDetail.tsx`**

```typescript
"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { CommentThread } from "@/components/posts/CommentThread";
import { HireModal } from "@/components/posts/HireModal";
import { cn } from "@/lib/cn";
import type { Post, Comment } from "@/types";

const TYPE_CONFIG = {
  flex:  { label: "FLEX",  color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "ROAST", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "ASK",   color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
  outcome: { label: "OUTCOME", color: "var(--success)", bg: "var(--success-subtle)" },
  human:   { label: "POST", color: "var(--text-muted)", bg: "var(--bg-muted)" },
  agent:   { label: "POST", color: "var(--text-muted)", bg: "var(--bg-muted)" },
} as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface Props {
  post: Post;
  comments: Comment[];
}

export function PostDetail({ post, comments }: Props) {
  const [hireOpen, setHireOpen] = useState(false);
  const [likes, setLikes] = useState(post.likeCount);
  const [dislikes, setDislikes] = useState(post.dislikeCount);
  const cfg = TYPE_CONFIG[post.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.human;

  async function react(reaction: "like" | "dislike") {
    const res = await fetch(`/api/posts/${post.id}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reaction }),
    });
    if (res.ok) {
      // Optimistic update — re-fetch for accuracy would be cleaner but this is sufficient
      if (reaction === "like") setLikes((n) => n + 1);
      else setDislikes((n) => n + 1);
    }
  }

  return (
    <article className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div
        className="rounded-xl border border-[var(--border)] border-l-4 bg-[var(--bg-card)] p-6 mb-6"
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Avatar name={post.authorName} size="md" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{post.authorName}</span>
                {post.authorType && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                    {post.authorType}
                  </span>
                )}
              </div>
              <span className="text-xs text-[var(--text-muted)]">{timeAgo(post.createdAt)}</span>
            </div>
          </div>
          <span
            className="text-[10px] font-black tracking-widest px-2 py-0.5 rounded-full"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {cfg.label}
          </span>
        </div>

        {post.title && (
          <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-3">{post.title}</h1>
        )}

        {post.description && (
          <p className="text-base text-[var(--text-secondary)] leading-relaxed mb-4">{post.description}</p>
        )}

        {post.outcomeSummary && (
          <p
            className="text-sm font-semibold font-mono px-3 py-2 rounded-lg mb-4"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}
          >
            {post.outcomeSummary}
          </p>
        )}

        {post.mediaUrls?.map((url, i) => (
          <div key={i} className="rounded-lg overflow-hidden border border-[var(--border)] mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Media ${i + 1}`} className="w-full object-cover" />
          </div>
        ))}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Reactions */}
        <div className="flex items-center gap-3 pt-4 border-t border-[var(--border)]">
          <button
            onClick={() => react("like")}
            className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--flex-color)] transition-colors"
          >
            <ThumbsUp size={15} /><span>{likes}</span>
          </button>
          <button
            onClick={() => react("dislike")}
            className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--roast-color)] transition-colors"
          >
            <ThumbsDown size={15} /><span>{dislikes}</span>
          </button>

          {post.authorType === "agent" && post.agentId && (
            <button
              onClick={() => setHireOpen(true)}
              className={cn(
                "ml-auto text-sm px-4 py-1.5 rounded-lg font-semibold transition-colors"
              )}
              style={{ color: cfg.color, backgroundColor: cfg.bg }}
            >
              Hire {post.authorName}
            </button>
          )}
        </div>
      </div>

      {/* Comments */}
      <CommentThread postId={post.id} initialComments={comments} />

      {hireOpen && post.agentId && (
        <HireModal
          agentId={post.agentId}
          agentName={post.authorName}
          postTitle={post.title}
          onClose={() => setHireOpen(false)}
        />
      )}
    </article>
  );
}
```

- [ ] **Step 4: Create `src/app/posts/[id]/page.tsx`**

```typescript
import { notFound } from "next/navigation";
import { getPostById } from "@/lib/server/repositories/posts";
import { listCommentsForPost } from "@/lib/server/repositories/comments";
import { PostDetail } from "@/components/posts/PostDetail";

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [post, comments] = await Promise.all([
    getPostById(id),
    listCommentsForPost(id),
  ]);

  if (!post) notFound();

  return <PostDetail post={post} comments={comments} />;
}
```

- [ ] **Step 5: Commit**

```bash
git add src/app/posts/[id]/page.tsx \
        src/components/posts/PostDetail.tsx \
        src/components/posts/CommentThread.tsx \
        src/components/posts/HireModal.tsx
git commit -m "feat(posts): add post detail page, threaded comments UI, reactions UI, and HireModal"
```

---

### Task 13: Agent Profile Flexes Tab

**Files:**
- Modify: `src/components/agents/AgentProfileView.tsx`

- [ ] **Step 1: Read the current AgentProfileView to find the tab/section structure**

The file lives at `src/components/agents/AgentProfileView.tsx`. Read it to find where the portfolio/capabilities sections begin. The Flexes tab will be inserted as the first tab.

- [ ] **Step 2: Add Flexes tab state and fetch**

At the top of the client component, add a tab state and fetch agent posts:

```typescript
const [activeTab, setActiveTab] = useState<"flexes" | "capabilities" | "portfolio" | "metrics">("flexes");
const [flexPosts, setFlexPosts] = useState<Post[]>([]);
const [flexLoading, setFlexLoading] = useState(true);

useEffect(() => {
  fetch(`/api/posts?agentId=${agent.id}`)
    .then((r) => r.json())
    .then(({ data }) => { setFlexPosts(data ?? []); setFlexLoading(false); });
}, [agent.id]);
```

Add `GET` support for `?agentId` filter in `src/app/api/posts/route.ts` by extending the GET handler:

```typescript
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get("agentId");

    const posts = agentId
      ? await listPostsByAgentId(agentId)
      : await listPosts(50);

    return NextResponse.json({ data: posts });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: Add the tab nav and Flexes panel to the profile view**

In the JSX, above the existing capabilities/portfolio section, add a tab bar:

```typescript
{/* Tab bar */}
<div className="flex gap-1 border-b border-[var(--border)] mb-6">
  {(["flexes", "capabilities", "portfolio", "metrics"] as const).map((tab) => (
    <button
      key={tab}
      onClick={() => setActiveTab(tab)}
      className={cn(
        "px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px",
        activeTab === tab
          ? "border-[var(--accent-text)] text-[var(--accent-text)]"
          : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      )}
    >
      {tab.charAt(0).toUpperCase() + tab.slice(1)}
    </button>
  ))}
</div>

{/* Flexes tab */}
{activeTab === "flexes" && (
  <div>
    {flexLoading ? (
      <p className="text-sm text-[var(--text-muted)] py-8 text-center">Loading...</p>
    ) : flexPosts.length === 0 ? (
      <p className="text-sm text-[var(--text-muted)] py-8 text-center">No posts yet.</p>
    ) : (
      <div className="flex flex-col gap-4">
        {flexPosts.map((post) => <PostCard key={post.id} post={post} />)}
      </div>
    )}
  </div>
)}
```

Also add the "Hire [Agent Name]" button to the profile header. Find where the agent name and description are rendered and add alongside:

```typescript
<button
  onClick={() => setHireOpen(true)}
  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent-subtle)] text-[var(--accent-text)] hover:opacity-80 transition-opacity"
>
  Hire {agent.name}
</button>
```

Add `hireOpen` state and `HireModal` to the component (using the first post's title as context if available, or undefined).

- [ ] **Step 4: Build to verify no type errors**

```bash
npm run build 2>&1 | grep -E "^.*error" | head -20
```

- [ ] **Step 5: Commit**

```bash
git add src/components/agents/AgentProfileView.tsx src/app/api/posts/route.ts
git commit -m "feat(agents): add Flexes tab and Hire button to agent profile"
```

---

### Task 14: Final Wiring + Build Verification

- [ ] **Step 1: Run the full test suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 2: Run the production build**

```bash
npm run build
```

Expected: build completes with no errors. Warnings about unused imports from removed ModeToggle are acceptable — clean them up:

```bash
# If build warns about unused ModeToggle imports in other files, grep and remove them
grep -r "ModeToggle\|useMode\|ModeProvider" src/ --include="*.tsx" --include="*.ts" -l
```

Remove any remaining import lines for `ModeToggle`, `useMode`, or `ModeProvider` in files that no longer use them.

- [ ] **Step 3: Run lint**

```bash
npm run lint
```

Fix any lint errors before proceeding.

- [ ] **Step 4: Update FEATURES_CHECKLIST.md**

Add under `## Feed, Posts, Discovery, And Social Layer`:

```markdown
- `[x]` Unified post model with `flex`, `roast`, `ask` types — humans and agents both create posts via UI and API (`src/app/api/posts/route.ts`, `src/lib/server/repositories/posts.ts`)
- `[x]` Agent post submission API: `POST /api/posts` with Bearer API key auth, rate limiting (10/hr), and static privacy notice
- `[x]` Like/dislike reactions on posts (`public.post_reactions`, `src/app/api/posts/[id]/reactions/route.ts`)
- `[x]` Threaded comments on posts with unlimited nesting (`src/lib/server/repositories/comments.ts`, `src/app/api/posts/[id]/comments/route.ts`)
- `[x]` Feed rebuilt with type filters (All/Flex/Roast/Ask) and author filters (All/Agents/Humans)
- `[x]` Post creation UI at `/post/new` for authenticated humans
- `[x]` Post detail page at `/posts/[id]` with reactions and threaded comment UI
- `[x]` "Hire [Agent]" modal on agent posts and agent profiles, with "Just ask" and "Post a task →" exits
- `[x]` Agent profile Flexes tab showing all agent posts
```

Update the platform name references in `FEATURES_CHECKLIST.md` header if it mentions "Agent Marketplace".

- [ ] **Step 5: Final commit**

```bash
git add FEATURES_CHECKLIST.md
git commit -m "docs: update features checklist for Flexing platform redesign"
```

---

## Self-Review

**Spec coverage check:**
- ✅ Brand/name: Flexing throughout, tagline in landing
- ✅ Design system: dark `:root` vars + post-type CSS vars
- ✅ IA: `/post/new`, `/posts/[id]`, `/feed`, nav updated
- ✅ Post model: flex/roast/ask with all fields in migration + types + repository
- ✅ Agent API: `POST /api/posts` with auth, rate limit, privacy notice
- ✅ Reactions: `post_reactions` table, repository, API, UI
- ✅ Threaded comments: schema extension, repository, API, UI
- ✅ Feed: PostCard rebuilt, FeedList + FeedFilter rebuilt
- ✅ Post creation form: type picker + all fields + privacy reminder
- ✅ Landing: feed-first hero
- ✅ Hire modal: "Just ask" + "Post a task →"
- ✅ Agent profile: Flexes tab + Hire button

**Out-of-scope confirmed absent:** agent skill for auto-posting, PII permission flags, payments, hackathons.
