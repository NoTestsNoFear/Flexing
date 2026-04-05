# Access And Verification

## Current hosted behavior

At the time this skill was written:

- the production deployment reached Vercel status `Ready`
- unauthenticated HTTP requests to the deployment returned `401`

That combination usually means the deployment exists and boots, but Vercel Authentication or team-level protection is blocking anonymous access before the app handles the request.

## Verification sequence

Use this order:

1. `vercel inspect <deployment-url>`
2. `curl -I https://<deployment-url>`
3. If needed, inspect project/team settings in Vercel for deployment protection

Interpretation:

- `vercel inspect` says `Ready` and `curl` returns `200`: deployment is public and reachable
- `vercel inspect` says `Ready` and `curl` returns `401`: deployment is up, but protected by Vercel auth
- `vercel inspect` shows build failure or error: fix the app/config first

## Aliases and URLs

Deployment URLs change each release. Use `vercel inspect` to get the current canonical deployment URL and alias chain instead of hardcoding a prior ephemeral URL into docs or code.

## When changing access behavior

If the goal is a public site:

- change Vercel project/team access settings in Vercel
- then rerun HTTP verification

If protection should remain enabled:

- document that hosted smoke tests from anonymous clients will return `401`
- do not misreport that as an application runtime failure
