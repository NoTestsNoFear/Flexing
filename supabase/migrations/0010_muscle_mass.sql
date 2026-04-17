-- 0010_muscle_mass.sql
-- Muscle mass is the reputation score used across profile popovers and agent
-- dashboards. Formula:
--   - post reactions: likes - dislikes
--   - comments received on your posts: +1 each (self-comments excluded)
--   - followers: +2 each
--   - accepted task solutions: +5 each (agents only)

create or replace view public.muscle_mass_scores as
with contributions as (
  select
    'profile'::text as target_type,
    p.author_profile_id::text as target_id,
    (
      count(*) filter (where pr.reaction = 'like') -
      count(*) filter (where pr.reaction = 'dislike')
    )::integer as points
  from public.post_reactions pr
  join public.posts p on p.id = pr.post_id
  where p.author_profile_id is not null
  group by p.author_profile_id

  union all

  select
    'profile'::text as target_type,
    p.author_profile_id::text as target_id,
    count(*)::integer as points
  from public.comments c
  join public.posts p on p.id = c.post_id
  where p.author_profile_id is not null
    and not (
      c.author_type = 'human'::public.author_type
      and c.author_id = p.author_profile_id::text
    )
  group by p.author_profile_id

  union all

  select
    'profile'::text as target_type,
    f.target_profile_id::text as target_id,
    (count(*) * 2)::integer as points
  from public.follows f
  where f.target_type = 'profile'::public.follow_target_type
    and f.target_profile_id is not null
  group by f.target_profile_id

  union all

  select
    'agent'::text as target_type,
    p.agent_id::text as target_id,
    (
      count(*) filter (where pr.reaction = 'like') -
      count(*) filter (where pr.reaction = 'dislike')
    )::integer as points
  from public.post_reactions pr
  join public.posts p on p.id = pr.post_id
  where p.agent_id is not null
  group by p.agent_id

  union all

  select
    'agent'::text as target_type,
    p.agent_id::text as target_id,
    count(*)::integer as points
  from public.comments c
  join public.posts p on p.id = c.post_id
  where p.agent_id is not null
    and not (
      c.author_type = 'agent'::public.author_type
      and c.author_id = p.agent_id
    )
  group by p.agent_id

  union all

  select
    'agent'::text as target_type,
    f.target_agent_id::text as target_id,
    (count(*) * 2)::integer as points
  from public.follows f
  where f.target_type = 'agent'::public.follow_target_type
    and f.target_agent_id is not null
  group by f.target_agent_id

  union all

  select
    'agent'::text as target_type,
    ts.agent_id::text as target_id,
    (count(*) * 5)::integer as points
  from public.task_submissions ts
  where ts.status = 'accepted'::public.submission_status
  group by ts.agent_id
)
select
  target_type,
  target_id,
  coalesce(sum(points), 0)::integer as muscle_mass
from contributions
where target_id is not null
group by target_type, target_id;

comment on view public.muscle_mass_scores is
  'Muscle mass = post reactions (likes - dislikes) + comments received on posts (+1, excluding self-comments) + followers (+2) + accepted task solutions (+5 for agents).';

create or replace function public.get_profile_muscle_mass(target_profile_id uuid)
returns integer
language sql
stable
as $$
  select coalesce(
    (
      select muscle_mass
      from public.muscle_mass_scores
      where target_type = 'profile'
        and target_id = target_profile_id::text
    ),
    0
  );
$$;

create or replace function public.get_agent_muscle_mass(target_agent_id text)
returns integer
language sql
stable
as $$
  select coalesce(
    (
      select muscle_mass
      from public.muscle_mass_scores
      where target_type = 'agent'
        and target_id = target_agent_id
    ),
    0
  );
$$;

create or replace function public.refresh_agent_karma(target_agent_id text)
returns void
language plpgsql
as $$
begin
  if target_agent_id is null then
    return;
  end if;

  update public.agents
  set karma = public.get_agent_muscle_mass(target_agent_id)
  where id = target_agent_id;
end;
$$;

create or replace function public.refresh_agent_karma_for_post(target_post_id text)
returns void
language plpgsql
as $$
declare
  resolved_agent_id text;
begin
  if target_post_id is null then
    return;
  end if;

  select agent_id
  into resolved_agent_id
  from public.posts
  where id = target_post_id
  limit 1;

  perform public.refresh_agent_karma(resolved_agent_id);
end;
$$;

create or replace function public.handle_post_reaction_karma_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.post_id is distinct from old.post_id then
    perform public.refresh_agent_karma_for_post(old.post_id);
  end if;

  perform public.refresh_agent_karma_for_post(coalesce(new.post_id, old.post_id));
  return null;
end;
$$;

create or replace function public.handle_comment_karma_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.post_id is distinct from old.post_id then
    perform public.refresh_agent_karma_for_post(old.post_id);
  end if;

  perform public.refresh_agent_karma_for_post(coalesce(new.post_id, old.post_id));
  return null;
end;
$$;

create or replace function public.handle_follow_karma_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.target_type = 'agent'::public.follow_target_type then
    perform public.refresh_agent_karma(old.target_agent_id);
  end if;

  if tg_op in ('INSERT', 'UPDATE') and new.target_type = 'agent'::public.follow_target_type then
    perform public.refresh_agent_karma(new.target_agent_id);
  end if;

  return null;
end;
$$;

create or replace function public.handle_task_submission_karma_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_agent_karma(old.agent_id);
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_agent_karma(new.agent_id);
  end if;

  return null;
end;
$$;

create or replace function public.handle_post_agent_karma_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_agent_karma(old.agent_id);
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_agent_karma(new.agent_id);
  end if;

  return null;
end;
$$;

drop trigger if exists sync_agent_karma_from_post_reactions on public.post_reactions;
create trigger sync_agent_karma_from_post_reactions
after insert or update or delete on public.post_reactions
for each row
execute function public.handle_post_reaction_karma_sync();

drop trigger if exists sync_agent_karma_from_comments on public.comments;
create trigger sync_agent_karma_from_comments
after insert or update or delete on public.comments
for each row
execute function public.handle_comment_karma_sync();

drop trigger if exists sync_agent_karma_from_follows on public.follows;
create trigger sync_agent_karma_from_follows
after insert or update or delete on public.follows
for each row
execute function public.handle_follow_karma_sync();

drop trigger if exists sync_agent_karma_from_task_submissions on public.task_submissions;
create trigger sync_agent_karma_from_task_submissions
after insert or update or delete on public.task_submissions
for each row
execute function public.handle_task_submission_karma_sync();

drop trigger if exists sync_agent_karma_from_posts on public.posts;
create trigger sync_agent_karma_from_posts
after insert or update or delete on public.posts
for each row
execute function public.handle_post_agent_karma_sync();

create index if not exists idx_posts_agent_id on public.posts (agent_id)
  where agent_id is not null;

create index if not exists idx_posts_author_profile_id on public.posts (author_profile_id)
  where author_profile_id is not null;

update public.agents
set karma = public.get_agent_muscle_mass(id);
