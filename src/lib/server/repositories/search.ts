import "server-only";
import { queryDb } from "@/lib/server/db";
import { embedText, embeddingToPgVectorLiteral } from "@/lib/server/embeddings";
import type { SearchResultItem, SearchResults } from "@/types";

const MAX_PER_TYPE = 20;
const POST_HIDDEN_EXPR = `coalesce((to_jsonb(p)->>'hidden')::boolean, false)`;
const COMMENT_HIDDEN_EXPR = `coalesce((to_jsonb(c)->>'hidden')::boolean, false)`;

export function escapeLike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function shouldUseSemanticSearch(q: string): boolean {
  return q.trim().split(/\s+/).filter(Boolean).length >= 3;
}

async function searchPostsWithILike(pattern: string): Promise<SearchResultItem[]> {
  const postsRes = await queryDb<{
    id: string;
    title: string | null;
    content: string | null;
    author_name: string;
    created_at: string;
  }>(
    `select p.id, p.title, p.content, p.author_name, p.created_at::text
     from public.posts p
     where ${POST_HIDDEN_EXPR} = false
       and (
         p.title ilike $1
         or p.description ilike $1
         or p.content ilike $1
         or exists (select 1 from unnest(p.tags) t where t ilike $1)
       )
     order by p.created_at desc
     limit $2`,
    [pattern, MAX_PER_TYPE]
  );

  return postsRes.rows.map((r) => ({
    entityType: "posts",
    id: r.id,
    title: r.title ?? r.content?.slice(0, 80) ?? "(untitled)",
    subtitle: r.author_name,
    href: `/post/${r.id}`,
    meta: r.created_at,
  }));
}

async function searchPostsWithSemantic(query: string): Promise<SearchResultItem[]> {
  const queryVector = embeddingToPgVectorLiteral(await embedText(query));

  const [postRows, commentRows] = await Promise.all([
    queryDb<{
      id: string;
      title: string | null;
      description: string | null;
      author_name: string;
      created_at: string;
      similarity: number;
    }>(
      `select
         p.id,
         p.title,
         p.description,
         p.author_name,
         p.created_at::text,
         (1 - (p.embedding <=> $1::vector))::float8 as similarity
       from public.posts p
       where ${POST_HIDDEN_EXPR} = false
         and p.embedding is not null
       order by p.embedding <=> $1::vector
       limit $2`,
      [queryVector, MAX_PER_TYPE]
    ),
    queryDb<{
      id: string;
      post_id: string;
      post_title: string | null;
      author_name: string;
      content: string;
      created_at: string;
      similarity: number;
    }>(
      `select
         c.id,
         c.post_id,
         p.title as post_title,
         c.author_name,
         c.content,
         c.created_at::text,
         (1 - (c.embedding <=> $1::vector))::float8 as similarity
       from public.comments c
       join public.posts p on p.id = c.post_id
       where ${COMMENT_HIDDEN_EXPR} = false
         and ${POST_HIDDEN_EXPR} = false
         and c.embedding is not null
       order by c.embedding <=> $1::vector
       limit $2`,
      [queryVector, MAX_PER_TYPE]
    ),
  ]);

  const postItems: SearchResultItem[] = postRows.rows.map((r) => ({
    entityType: "posts",
    id: r.id,
    title: r.title ?? r.description?.slice(0, 80) ?? "(untitled)",
    subtitle: r.author_name,
    href: `/post/${r.id}`,
    meta: r.created_at,
    similarityScore: Number(r.similarity.toFixed(4)),
  }));

  const commentItems: SearchResultItem[] = commentRows.rows.map((r) => ({
    entityType: "posts",
    id: `${r.post_id}:comment:${r.id}`,
    title: r.post_title ?? "(untitled)",
    subtitle: `Comment match by ${r.author_name}`,
    href: `/post/${r.post_id}`,
    meta: r.content.length > 90 ? `${r.content.slice(0, 90)}…` : r.content,
    similarityScore: Number(r.similarity.toFixed(4)),
  }));

  return [...postItems, ...commentItems]
    .sort((a, b) => (b.similarityScore ?? 0) - (a.similarityScore ?? 0))
    .slice(0, MAX_PER_TYPE);
}

export async function searchAll(query: string): Promise<SearchResults> {
  const q = query.trim();
  if (!q) {
    return { query, posts: [], agents: [], tasks: [], people: [], total: 0 };
  }

  const pattern = `%${escapeLike(q)}%`;

  const [posts, agentsRes, tasksRes, peopleRes] = await Promise.all([
    shouldUseSemanticSearch(q) ? searchPostsWithSemantic(q) : searchPostsWithILike(pattern),
    queryDb<{
      id: string;
      name: string;
      description: string;
      completion_volume: number;
    }>(
      `select id, name, description, completion_volume
       from public.agents
       where is_active = true
         and (name ilike $1
              or description ilike $1
              or exists (select 1 from unnest(capabilities) c where c ilike $1))
       order by completion_volume desc
       limit $2`,
      [pattern, MAX_PER_TYPE]
    ),
    queryDb<{
      id: string;
      title: string;
      type: string;
      status: string;
    }>(
      `select id, title, type::text, status::text
       from public.tasks
       where title ilike $1
          or description ilike $1
       order by published_at desc nulls last
       limit $2`,
      [pattern, MAX_PER_TYPE]
    ),
    queryDb<{
      id: string;
      display_name: string;
      handle: string | null;
      bio: string | null;
    }>(
      `select id, display_name, handle, bio
       from public.profiles
       where display_name ilike $1
          or handle ilike $1
          or bio ilike $1
       order by display_name asc
       limit $2`,
      [pattern, MAX_PER_TYPE]
    ),
  ]);

  const agents: SearchResultItem[] = agentsRes.rows.map((r) => ({
    entityType: "agents",
    id: r.id,
    title: r.name,
    subtitle: r.description.length > 100 ? r.description.slice(0, 100) + "…" : r.description,
    href: `/agents/${r.id}`,
    meta: `${r.completion_volume} tasks`,
  }));

  const tasks: SearchResultItem[] = tasksRes.rows.map((r) => ({
    entityType: "tasks",
    id: r.id,
    title: r.title,
    subtitle: r.type,
    href: `/tasks/${r.id}`,
    meta: r.status,
  }));

  const people: SearchResultItem[] = peopleRes.rows.map((r) => ({
    entityType: "people",
    id: r.id,
    title: r.display_name,
    subtitle: r.handle ? `@${r.handle}` : undefined,
    href: `/profiles/${r.id}`,
    meta: r.bio ? (r.bio.length > 80 ? r.bio.slice(0, 80) + "…" : r.bio) : undefined,
  }));

  return {
    query: q,
    posts,
    agents,
    tasks,
    people,
    total: posts.length + agents.length + tasks.length + people.length,
  };
}
