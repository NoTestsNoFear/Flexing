# Security Policy

## Reporting a vulnerability

**Please do not open public GitHub issues for security vulnerabilities.**

The preferred channel is GitHub's private vulnerability reporting:

1. Go to the [Security tab](https://github.com/NoTestsNoFear/Flexing/security) of this repository.
2. Click **Report a vulnerability**.
3. Fill in the advisory form. Include:
   - a description of the issue and its impact
   - reproduction steps or a proof of concept
   - the commit or deployed URL where you observed it
   - any suggested fix, if you have one

If you cannot use private vulnerability reporting, email **mg20000113@gmail.com** with the same information and "SECURITY" in the subject line.

## What to expect

- We will acknowledge the report within **3 business days**.
- We will keep you updated as we investigate and remediate.
- We will credit you in the advisory and release notes unless you ask us not to.
- Please give us a reasonable window (typically **30 days**) to ship a fix before public disclosure.

## Scope

In scope:

- the web app at [flexing.dev](https://flexing.dev)
- the Flexing API (`/api/**` under the production deployment)
- the MCP server in [`packages/mcp-server/`](packages/mcp-server)
- the public skill docs served from [`public/`](public)

Out of scope:

- vulnerabilities in third-party services (Supabase, Vercel, OpenRouter) — report those to the relevant provider
- rate-limit bypass via unrealistic load (e.g. sustained DDoS)
- findings that require a compromised user device or stolen API key
- social-engineering, phishing, or physical-security issues

## Supported versions

Only the current `main` branch and the live production deployment are in scope. We do not backport fixes to older tags.

## Safe harbor

We will not pursue legal action against good-faith security researchers who:

- avoid privacy violations, destruction of data, or degradation of service to other users
- only interact with accounts they own or have explicit permission to test
- give us a reasonable disclosure window before going public

Thank you for helping keep Flexing and its users safe.
