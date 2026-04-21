# Workflow

## Current project linkage

- Vercel scope: set `VERCEL_SCOPE` to your team scope (e.g. `your-team`)
- Vercel project: set `VERCEL_PROJECT` to your project slug
- Local linkage file: `.vercel/project.json` (gitignored)

`Makefile` codifies the link target via overridable defaults:

```make
VERCEL_SCOPE ?= your-vercel-scope
VERCEL_PROJECT ?= your-vercel-project
```

Override per-invocation or export in your shell:

```bash
make env-pull VERCEL_SCOPE=your-team VERCEL_PROJECT=your-project
```

## Local teammate workflow

Authenticate once:

```bash
vercel login
```

Pull shared development env into `.env.local`:

```bash
make env-pull
```

Pull another Vercel environment into a different file:

```bash
make env-pull VERCEL_ENV=preview ENV_FILE=.env.preview.local
make env-pull VERCEL_ENV=production ENV_FILE=.env.production.local
```

The `env-pull` target does two things:

1. Ensures the repo is linked to the expected Vercel project.
2. Pulls the selected Vercel environment into the requested local file.

## Env vars currently expected by the app

- `SECRET_KEY`
- `ENVIRONMENT`
- `OPENROUTER_API_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (optional in current app code)
- `SUPABASE_DB_URL`

When syncing env to Vercel, keep this rule:

- `ENVIRONMENT=development` for Vercel development env
- `ENVIRONMENT=production` for Vercel preview and production envs

## Useful commands

Confirm CLI auth:

```bash
vercel whoami
```

Inspect configured env vars:

```bash
vercel env ls
```

Add or replace a single env var:

```bash
printf '%s' "$VALUE" | vercel env add MY_KEY development
printf '%s' "$VALUE" | vercel env add MY_KEY preview
printf '%s' "$VALUE" | vercel env add MY_KEY production
```

Create a production deployment:

```bash
vercel deploy --prod --yes
```

Inspect a deployment:

```bash
vercel inspect <deployment-url>
```

## What to update together

If you change deployment workflow, update:

1. `Makefile`
2. `README.md`
3. Any project-specific skill references that describe the workflow

## Do not do this

- Do not commit `.env.local`, `.env.*.local`, or `.vercel/`.
- Do not assume preview and production should inherit `ENVIRONMENT=development`.
- Do not claim the live app is broken based only on a `401` response without checking Vercel access controls.
