# Agent Instructions

This file is the shared project instruction entrypoint for coding agents in this repository.

- Codex reads `AGENTS.md` from the repo path automatically.
- Claude Code should load this same guidance through `CLAUDE.md`.
- Keep shared policy here. Put topic-specific guidance in `agents/`.

## Routing

Use these files in addition to this one when the task touches their area:

- `agents/backend.md` for APIs, data models, repositories, schemas, migrations, server code, and backend tests.
- `agents/frontend.md` for pages, components, styling, interaction design, accessibility, and responsive behavior.
- For full-stack work, read both before making non-trivial changes.

## Core Engineering Rules

- Prefer modular, reusable designs over one-off implementations.
- Keep responsibilities separated. Avoid mixing UI, validation, persistence, and orchestration logic in the same module unless the scope is trivial.
- Favor composition over duplication. Extract shared utilities when the pattern is stable.
- Write strongly typed code. Prefer explicit types, validated inputs, and narrow interfaces. Avoid `any` unless there is a documented reason.
- Extend existing patterns before introducing a new abstraction.

## Quality Bar

- Add or update tests for behavior changes, bug fixes, non-trivial logic, and regression-prone paths.
- Keep TypeScript, lint, build, and test surfaces passing for the code you touch.
- Treat incomplete coverage as a risk to reduce, not something to ignore.
- Do not ship silent behavior changes without updating tests or documentation.

## Docs And Skills

- Check `docs/README.md` first when you need project context.
- Use the existing documentation in `docs/` before making architectural assumptions.
- Check `.codex/skills/` for repo-specific skills before non-trivial backend, infrastructure, or deployment work.
- If a relevant skill exists, follow it. If guidance is missing or outdated, update the skill as part of the task when appropriate.
- Prefer updating the durable source of truth instead of leaving important context only in chat history.

## Maintenance Expectations

- If you learn a durable project rule, workflow, invariant, or file map while doing a task, update the relevant documentation or skill.
- If you change behavior, contracts, architecture, setup steps, or operational workflow, update `docs/` in the same change.
- If the user gives new standing guidance, update this file and any affected files in `agents/`, `docs/`, or `.codex/skills/` so future agents inherit it.
- Keep guidance synchronized with the codebase. Stale instructions are a bug.

## Repo Starting Points

- `docs/README.md` for project overview and reading order.
- `docs/infrastructure/` for deployment and database workflow details.
- `docs/core/` and `docs/platform/` for product and domain context.
- `.codex/skills/agent-marketplace-supabase/` for Supabase and backend workflow guidance.
- `.codex/skills/agent-marketplace-vercel/` for Vercel and deployment guidance.
