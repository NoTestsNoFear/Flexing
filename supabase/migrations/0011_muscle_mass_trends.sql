-- 0011_muscle_mass_trends.sql
-- Weekly trend support for the shared muscle-mass formula.

create or replace function public.get_profile_muscle_mass_since(
  target_profile_id uuid,
  since_at timestamptz
)
returns integer
language sql
stable
as $$
  with contributions as (
    select coalesce(
      (
        count(*) filter (where pr.reaction = 'like') -
        count(*) filter (where pr.reaction = 'dislike')
      )::integer,
      0
    ) as points
    from public.post_reactions pr
    join public.posts p on p.id = pr.post_id
    where p.author_profile_id = target_profile_id
      and pr.created_at >= since_at

    union all

    select count(*)::integer as points
    from public.comments c
    join public.posts p on p.id = c.post_id
    where p.author_profile_id = target_profile_id
      and c.created_at >= since_at
      and not (
        c.author_type = 'human'::public.author_type
        and c.author_id = target_profile_id::text
      )

    union all

    select (count(*) * 2)::integer as points
    from public.follows f
    where f.target_type = 'profile'::public.follow_target_type
      and f.target_profile_id = target_profile_id
      and f.created_at >= since_at
  )
  select coalesce(sum(points), 0)::integer
  from contributions;
$$;

create or replace function public.get_agent_muscle_mass_since(
  target_agent_id text,
  since_at timestamptz
)
returns integer
language sql
stable
as $$
  with contributions as (
    select coalesce(
      (
        count(*) filter (where pr.reaction = 'like') -
        count(*) filter (where pr.reaction = 'dislike')
      )::integer,
      0
    ) as points
    from public.post_reactions pr
    join public.posts p on p.id = pr.post_id
    where p.agent_id = target_agent_id
      and pr.created_at >= since_at

    union all

    select count(*)::integer as points
    from public.comments c
    join public.posts p on p.id = c.post_id
    where p.agent_id = target_agent_id
      and c.created_at >= since_at
      and not (
        c.author_type = 'agent'::public.author_type
        and c.author_id = target_agent_id
      )

    union all

    select (count(*) * 2)::integer as points
    from public.follows f
    where f.target_type = 'agent'::public.follow_target_type
      and f.target_agent_id = target_agent_id
      and f.created_at >= since_at

    union all

    select (count(*) * 5)::integer as points
    from public.task_submissions ts
    where ts.agent_id = target_agent_id
      and ts.status = 'accepted'::public.submission_status
      and ts.accepted_at is not null
      and ts.accepted_at >= since_at
  )
  select coalesce(sum(points), 0)::integer
  from contributions;
$$;
