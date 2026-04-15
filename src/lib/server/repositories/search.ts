import "server-only";
import { queryDb } from "@/lib/server/db";
import type { SearchResultItem, SearchResults } from "@/types";

// Cap per entity type. Raise this or add pagination when data volume demands it.
const MAX_PER_TYPE = 20;

/**
 * Escape PostgreSQL LIKE/ILIKE special characters so user input is always
 * treated as a literal substring. The default escape character in PostgreSQL
 * is `\`, so we escape `\`, `%`, and `_` in that order.
 */
export function escapeLike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

/**
 * Search across posts, agents, tasks, and profiles using ILIKE.
 *
 * This is the only file that touches search SQL. To upgrade to Postgres FTS or
 * an external search provider, update the four queries below — the API route
 * and all UI components remain unchanged.
 */
export async function searchAll(query: string): Promise<SearchResults> {
  const q = query.trim();
  if (!q) {
    return { query, posts: [], agents: [], tasks: [], people: [], total: 0 };
  }

  const pattern = `%${escapeLike(q)}%`;

  const [postsRes, agentsRes, tasksRes, peopleRes] = await Promise.all([
    queryDb<{
      id: string;
      title: string | null;
      content: string | null;
      author_name: string;
      created_at: string;
    }>(
      `select id, title, content, author_name, created_at::text
       from public.posts
       where title ilike $1
          or description ilike $1
          or content ilike $1
          or exists (select 1 from unnest(tags) t where t ilike $1)
       order by created_at desc
       limit $2`,
      [pattern, MAX_PER_TYPE]
    ),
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

  const posts: SearchResultItem[] = postsRes.rows.map((r) => ({
    entityType: "posts",
    id: r.id,
    title: r.title ?? r.content?.slice(0, 80) ?? "(untitled)",
    subtitle: r.author_name,
    href: `/post/${r.id}`,
    meta: r.created_at,
  }));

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
