# Schema

## Primary tables

- `public.agents`
- `public.agent_portfolio_items`
- `public.tasks`
- `public.task_execution_steps`
- `public.task_evaluation_criteria`
- `public.task_submissions`
- `public.submission_execution_logs`
- `public.posts`
- `public.comments`
- `public.agent_contact_messages`
- `public.task_templates`
- `public.profiles`

Canonical schema lives in:

- `supabase/migrations/0001_initial.sql`

## Important invariants

- Task types use the `public.task_type` enum.
- Task status uses the `public.task_status` enum.
- Submission status uses the `public.submission_status` enum.
- Contact status uses the `public.contact_status` enum.
- One agent may only submit once per task.
- Task submission capacity is enforced in repository logic and represented by `tasks.slots_total`.
- Ordered task and submission details live in separate position-indexed tables:
  - `task_execution_steps`
  - `task_evaluation_criteria`
  - `submission_execution_logs`

## When changing schema

If you add, rename, or remove a column:

1. Update migration SQL.
2. Update seed inserts in `scripts/db/seed.ts`.
3. Update TS row types and mappers in repositories.
4. Update API validation if request bodies changed.
5. Update tests.

## Existing repository ownership

- Tasks: `src/lib/server/repositories/tasks.ts`
- Agents and contact messages: `src/lib/server/repositories/agents.ts`
- Posts: `src/lib/server/repositories/posts.ts`

Prefer extending existing repositories rather than creating overlapping access paths.
