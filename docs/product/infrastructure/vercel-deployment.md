# Vercel Deployment

This document is the current implementation handoff for deployment, env management, and hosted verification on Vercel.

Last verified in this repo on **April 5, 2026**.

## Current Deployment Model

The app is deployed as a standard Next.js app on Vercel.

Important current facts:

- framework: Next.js
- app root: repository root
- there is **no committed `vercel.json`** in the repo at this point
- Vercel CLI auto-detected Next.js settings during project linking

During linking, Vercel reported these project settings:

- Build Command: `next build`
- Development Command: `next dev --port $PORT`
- Install Command: package-manager auto-detect
- Output Directory: Next.js default

## Current Vercel Project Linkage

The current linked Vercel target is configured via environment overrides at
link time. The `Makefile` exposes overridable defaults:

- `VERCEL_SCOPE` — your Vercel team/scope slug
- `VERCEL_PROJECT` — your Vercel project slug

Local linkage is stored in:

- `.vercel/project.json`

That file contains the Vercel `projectId` and `orgId`, but `.vercel/` is gitignored and stays local-only.

## Required CLI Workflow

Developers need:

1. `vercel login`
2. access to the linked Vercel project

Useful checks:

```bash
vercel whoami
vercel env ls
```

## Shared Env Management

### Source of truth

For hosted environments, Vercel env vars are the source of truth.

Local env files are for local development only and are ignored by git:

- `.env.local`
- `.env.*.local`

### Current repo workflow

The repo has a root `Makefile` with:

```make
VERCEL_SCOPE ?= your-vercel-scope
VERCEL_PROJECT ?= your-vercel-project
VERCEL_ENV ?= development
ENV_FILE ?= .env.local
```

Override per-invocation:

```bash
make env-pull VERCEL_SCOPE=your-team VERCEL_PROJECT=your-project
```

And the main target:

```bash
make env-pull
```

What it does:

1. ensures the local repo is linked to the expected Vercel project
2. pulls the selected Vercel environment into the selected local file

Examples:

```bash
make env-pull
make env-pull VERCEL_ENV=preview ENV_FILE=.env.preview.local
make env-pull VERCEL_ENV=production ENV_FILE=.env.production.local
```

### Env vars expected by the app

Current app env surface:

- `SECRET_KEY`
- `ENVIRONMENT`
- `OPENROUTER_API_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`

### Current sync rule used during setup

The Vercel envs were intentionally mapped like this:

- `development`
  - `ENVIRONMENT=development`
- `preview`
  - `ENVIRONMENT=production`
- `production`
  - `ENVIRONMENT=production`

That matters because the app reads `ENVIRONMENT` from `src/lib/server/env.ts`, and preview/production should not behave like local development.

### Important current nuance

`SUPABASE_SERVICE_ROLE_KEY` is optional in code and was only meant to be pushed to Vercel if non-empty locally.

If future features start using `src/lib/server/supabase-admin.ts` in production paths, confirm that the service-role key is actually configured in Vercel before relying on it.

## Deployment Commands

### Production deploy

```bash
vercel deploy --prod --yes
```

### Inspect a deployment

```bash
vercel inspect <deployment-url>
```

### Inspect configured env vars

```bash
vercel env ls
```

### Add one env var manually

```bash
printf '%s' "$VALUE" | vercel env add MY_KEY development
printf '%s' "$VALUE" | vercel env add MY_KEY preview
printf '%s' "$VALUE" | vercel env add MY_KEY production
```

## Last Known Verified Vercel State

As of **April 5, 2026**, the following was verified:

- the repo was linked successfully via `vercel link --yes --project <your-project>`
- env vars were present in:
  - development
  - preview
  - production
- `make env-pull ENV_FILE=.env.pulled.local` completed successfully
- a production deploy completed successfully
- `vercel inspect` reported the deployment status as `Ready`

Deployment URLs generally take these shapes (placeholders shown):

- `https://<project>-<build-hash>-<scope>.vercel.app` (immutable per-build URL)
- `https://<project>-<scope>.vercel.app` (team alias)
- `https://<project>-<alt-alias>.vercel.app` (auto-assigned alias)

Use `vercel inspect` for the current deployment and alias chain — never hardcode a build-hash URL in docs or code.

## Hosted Verification And The 401 Caveat

### What was observed

The following combination was observed on **April 5, 2026**:

- `vercel inspect` said the production deployment was `Ready`
- anonymous `curl -I` requests returned `401`

That does **not** imply the app failed to boot.

The more likely explanation is that Vercel Authentication or team-level deployment protection is enabled and intercepting anonymous requests before the app handles them.

### Correct interpretation

- `Ready` + `200`
  - public deployment is reachable
- `Ready` + `401`
  - deployment exists and is healthy enough to serve, but access is protected
- build failure / error in `vercel inspect`
  - deployment itself failed and needs code/config work

### Verification sequence to repeat

1. `vercel inspect <deployment-url>`
2. `curl -I https://<deployment-url>`
3. if needed, check project/team protection settings in Vercel

Do not report a hosted app failure from a `401` alone without checking deployment protection.

## Application Concerns Relevant To Vercel

### OpenRouter

`POST /api/chat` depends on `OPENROUTER_API_KEY`.

If that key is missing in Vercel:

- the route returns `500`
- the error message is `OPENROUTER_API_KEY is not configured.`

### Chat rate limiting

`POST /api/chat` now enforces a lightweight in-memory rate limit of **20 requests per hour per request IP**.

Important Vercel nuance:

- The current limiter is process-local memory and works as a guardrail, not a globally synchronized limit.
- Under horizontal scaling, counters are not shared across instances.
- If stronger global guarantees are needed, move this to a shared store (for example Redis/Upstash) while preserving the same route contract (`429` + `Retry-After`).

### Health endpoint

Health endpoints:

- `GET /health`
- `GET /api/health`

These return:

```json
{
  "status": "ok",
  "environment": "<ENVIRONMENT>"
}
```

This is the fastest hosted sanity check once access settings allow the request through.

### Database access from Vercel

The server runtime expects:

- `SUPABASE_DB_URL`

This powers:

- repository queries
- task creation
- solution submission
- contact message writes
- any server-side PostgreSQL operations

If the DB URL is wrong or missing, core marketplace routes will fail even if the frontend renders.

## What Was Already Verified Locally Before Deployment

The following commands were run successfully before the Vercel deploy step:

```bash
npm install
npm run db:bootstrap
npm run lint
npm run build
npm test
npm run test:coverage
```

That means the Vercel deployment was not the first execution of the code path. The app and DB-backed backend had already been exercised locally.

## Operational Rules For Future Changes

If you change deployment workflow, update all of:

1. `Makefile`
2. `README.md`
3. this document

If you change env requirements, update all of:

1. `.env.example`
2. `src/lib/server/env.ts`
3. Vercel env values
4. this document

If a future engineer adds a committed `vercel.json`, document:

- why it was needed
- which default Vercel behavior it replaces
- whether `make env-pull` or project linking assumptions also need to change

## Troubleshooting Checklist

### `make env-pull` fails

Check:

- `vercel` CLI is installed
- you are logged in with `vercel login`
- your account has access to the linked `<scope>/<project>` on Vercel
- `VERCEL_SCOPE` and `VERCEL_PROJECT` are set correctly (override the Makefile defaults or export in your shell)

### Deploy is `Ready` but site is `401`

Check:

- Vercel Authentication / protection settings
- whether the test request is anonymous

### Deploy boots but APIs fail

Check:

- `OPENROUTER_API_KEY`
- `SUPABASE_DB_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`

### Health route works but DB-backed APIs fail

Check:

- database env values
- Supabase pooler host/password/port in `SUPABASE_DB_URL`
- whether the configured database still has the expected schema and seeded baseline
