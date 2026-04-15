---
name: agent-marketplace-vercel
description: Use when working on this repository's Vercel deployment, project linkage, environment variables, deploy workflow, or hosted verification. Covers how this app is linked to Vercel, how local teammates should pull env vars, how to deploy safely, and how to diagnose Vercel-specific access or configuration issues.
---

# Agent Marketplace Vercel

Use this skill for any task that touches:

- Vercel project linkage or CLI workflow
- deployment configuration or production releases
- shared environment variables in Vercel
- local env pull setup for teammates
- hosted verification, aliases, or Vercel access issues

## First checks

1. Read [references/workflow.md](references/workflow.md).
2. If the task involves deploy visibility, auth, or live-site verification, also read [references/access.md](references/access.md).
3. Inspect `README.md` and `Makefile` before changing deployment workflow.

## Rules

- Treat `.env.local` and any pulled env files as secrets. Do not commit them.
- Do not hardcode secrets in source files. Vercel env should be the source of truth for hosted deployments.
- Keep the repo-level workflow stable for teammates. If you change how env sync works, update `Makefile` and `README.md` together.
- Do not commit `.vercel/`; it is local linkage state and is already gitignored.
- When promoting config to Vercel, account for environment-specific values. In this repo, `ENVIRONMENT=development` is appropriate only for Vercel development env, not preview/production.
- Verify the deployment from Vercel’s side as well as from HTTP. A `Ready` deployment can still return `401` if Vercel Authentication is enabled.
- If deployment/infrastructure work changes feature rollout status, update both `docs/features-completed.md` and `docs/features-roadmap.md`.

## Standard workflow

1. Confirm CLI auth with `vercel whoami`.
2. Link the repo if needed with `vercel link --yes --scope ... --project ...`.
3. Sync or inspect env vars with `vercel env ls` and `make env-pull`.
4. If changing deployment docs or workflows, update `README.md` and `Makefile`.
5. Deploy with:
   ```bash
   vercel deploy --prod --yes
   ```
6. Verify with:
   ```bash
   vercel inspect <deployment-url>
   curl -I https://<deployment-url>
   ```

## File map

- Team env pull target: `Makefile`
- Deployment docs: `README.md`
- Local Vercel linkage: `.vercel/project.json`
- App runtime env parsing: `src/lib/server/env.ts`

## Validation target

The repo should finish with:

- a valid Vercel project link
- env vars available in the intended Vercel environments
- teammate env pull workflow documented and working
- deployment status `Ready`
- any access limitation clearly explained if hosted HTTP checks return `401`

Load the reference files before changing non-trivial Vercel workflow.
