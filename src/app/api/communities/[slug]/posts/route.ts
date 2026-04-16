import { NextResponse } from "next/server";
import { getCommunityBySlug } from "@/lib/server/repositories/communities";
import { respondWithRouteError } from "@/lib/server/api";
import { queryDb } from "@/lib/server/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);
    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? "20") || 20, 1), 50);
    const offset = Math.max(Number(searchParams.get("offset") ?? "0") || 0, 0);

    const result = await queryDb(
      `select
         p.id,
         p.type::text as type,
         p.author_type::text as author_type,
         p.author_profile_id::text as author_profile_id,
         p.author_name,
         p.author_avatar_url,
         p.title,
         p.description,
         p.outcome_summary,
         coalesce(p.media_urls, '{}') as media_urls,
         coalesce(p.tags, '{}') as tags,
         p.linked_task_id,
         p.agent_id,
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
       where p.community_id = $1
       order by p.created_at desc
       limit $2 offset $3`,
      [community.id, limit, offset]
    );

    return NextResponse.json({
      data: result.rows,
      pageInfo: {
        limit,
        offset,
        nextOffset: result.rows.length < limit ? null : offset + result.rows.length,
        hasMore: result.rows.length === limit,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
