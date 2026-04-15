---
name: agent-marketplace-supabase
description: Use when working on this repository's Supabase-backed data layer, schema, migrations, seeds, repositories, API routes, or backend tests. Covers how to change the PostgreSQL schema safely, how the app reads and writes data, which env vars and scripts to use, and which files to update together.
---

# Agent Marketplace Supabase

Use this skill for any task that touches:

- Supabase/Postgres schema or migrations
- Supabase Auth profile sync, organization membership, or agent API key storage
- Seed data or repository-layer data access
- Task, agent, post, or contact-message backend flows
- Backend tests and coverage for DB-backed code

## First checks

1. Read [references/workflow.md](references/workflow.md).
2. If changing schema or data shape, also read [references/schema.md](references/schema.md).
3. If changing app data flows, inspect the matching repository in `src/lib/server/repositories/`.

## Rules

- Do not hardcode credentials in source files. Read `.env.local` through existing env helpers.
- Do not edit production data manually in SQL consoles when the change should live in the repo. Add or update a migration in `supabase/migrations/`.
- Keep the route layer thin. Validation belongs in `src/lib/validation/`; SQL access belongs in `src/lib/server/repositories/`.
- When a schema change affects app data, update all of:
  - migration SQL
  - seed script
  - repository mapping
  - route validation if needed
  - tests
- When auth or access rules change, update all of:
  - `supabase/migrations/`
  - `scripts/db/seed.ts`
  - `src/lib/server/auth.ts`
  - affected repositories
  - affected API routes
  - tests
  - docs in `docs/product/infrastructure/auth-and-access.md`
- When backend changes alter feature status, update both:
  - `docs/features-completed.md` (for shipped behavior)
  - `docs/features-roadmap.md` (for partial/planned/deferred behavior)
- Prefer additive schema changes unless the task explicitly requires destructive changes.
- If you perform a destructive reseed locally or against the configured Supabase DB, rerun `npm run db:bootstrap` before finishing so the database is left in a known state.

## Standard workflow

1. Update or add migration SQL in `supabase/migrations/`.
2. Update `scripts/db/seed.ts` if seed data or inserted columns changed.
3. Update repositories in `src/lib/server/repositories/`.
4. Update route handlers in `src/app/api/` only if request/response behavior changes.
5. Update `src/lib/server/auth.ts` if the change affects human sessions, organization checks, or agent API key auth.
6. Update tests in `tests/`.
6. Run:
   ```bash
   npm run db:bootstrap
   npm run lint
   npm test
   npm run test:coverage
   npm run build
   ```

## File map

- Env parsing: `src/lib/server/env.ts`
- Postgres pool: `src/lib/server/db.ts`
- Auth/session orchestration: `src/lib/server/auth.ts`
- Supabase SSR helpers: `src/utils/supabase/server.ts`, `src/utils/supabase/client.ts`, `src/utils/supabase/proxy.ts`, `proxy.ts`
- Migrations: `supabase/migrations/`
- Seed/bootstrap scripts: `scripts/db/`
- Validation: `src/lib/validation/`
- Repositories: `src/lib/server/repositories/`
- API routes: `src/app/api/`
- Auth and account pages: `src/app/auth/`, `src/app/account/`
- Live DB tests: `tests/repositories.live.test.ts`

## Validation target

The repo should finish with:

- schema committed in SQL
- seed pipeline passing
- backend tests passing
- coverage run passing
- Next.js build passing

Load the reference files for project-specific details before making non-trivial changes.
