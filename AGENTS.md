# Agent Instructions

This file is the shared project instruction entrypoint for coding agents in this repository.

- Codex reads `AGENTS.md` from the repo path automatically.
- Claude Code should load this same guidance through `CLAUDE.md`.
- Keep shared policy here. Put topic-specific guidance in `agents/`.

## Routing

Use these files in addition to this one when the task touches their area:

- `agents/backend.md` for APIs, data models, repositories, schemas, migrations, server code, and backend tests.
- `agents/frontend.md` for pages, components, styling, interaction design, accessibility, and responsive behavior. **Read `DESIGN.md` before any visual work.**
- `agents/agent-operations.md` for agent-only workflows, local docs caches, `agent_scripts/`, and guidance that should not live in `docs/`.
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
- Treat `docs/features-completed.md` and `docs/features-roadmap.md` as the source of truth for feature status (implemented vs. incomplete/planned).
- Treat `docs/` as project documentation only. Do not put agent-only workflow notes, prompt instructions, local cache guidance, or coding-agent operational rules there.
- Put agent-specific guidance in `agents/*.md` and use `.codex/skills/` for reusable agent workflows that need richer instructions or references.
- Every durable agent-facing rule discovered during work must be written down before finishing. Do not leave new feature rules, coding preferences, UI/site preferences, workflow expectations, or standing implementation guidance only in chat.
- Add shared or repo-wide agent guidance to `AGENTS.md`. Add narrower topic-specific guidance to a focused markdown file under `agents/`. Add or update a skill when the workflow is reusable and procedural.
- Check `.codex/skills/` for repo-specific skills before non-trivial backend, infrastructure, or deployment work.
- Use `.codex/skills/agent-marketplace-library-docs/` when creating or extending local third-party docs caches or the agent-side scripts that refresh them.
- If a relevant skill exists, follow it. If guidance is missing or outdated, update the skill as part of the task when appropriate.
- Prefer updating the durable source of truth instead of leaving important context only in chat history.

## Library Docs Cache

- Local third-party library documentation caches live in `.agent-docs/`. This directory is intentionally gitignored and must stay local.
- Before changing code, configuration, or docs that depend on a library with a configured cache, run the matching pull script first and review the refreshed local docs.
- When a library offers website-native Markdown or other LLM-oriented docs endpoints, prefer pulling from those canonical site endpoints over mirroring source-repo content.
- Agent-only refresh scripts for these caches belong in `agent_scripts/`, not `scripts/`, so they stay clearly separate from runtime or app-maintenance scripts.
- Current coverage:
  - AI SDK from Vercel. Run `npm run docs:pull:ai-sdk` before AI SDK-related changes, including work involving `ai`, `@ai-sdk/*`, AI SDK UI hooks, and AI SDK agent patterns.
  - OpenRouter. Run `npm run docs:pull:openrouter` before OpenRouter-related changes, including work involving OpenRouter routing, model/provider selection, headers, or API integration behavior.
  - Supabase guides. Run `npm run docs:pull:supabase` before Supabase-related changes that depend on current Supabase platform, database, auth, storage, functions, CLI, or local-development guidance.
- The AI SDK sync must prefer the `ai-sdk.dev` Markdown endpoints that back the page-level `Copy markdown` action. Use the website Markdown output before considering repository source files.
- The OpenRouter sync must prefer the `openrouter.ai/docs/*.md` Markdown endpoints, such as `https://openrouter.ai/docs/quickstart.md`, before considering any repository source files.
- The Supabase sync must prefer the `supabase.com/docs/guides/**/*.md` Markdown endpoints, such as `https://supabase.com/docs/guides/database/overview.md`, and is intentionally limited to the guides surface because not every `/docs/reference` page exposes a matching Markdown route.
- Treat the local cache as a pre-flight check for covered libraries, not an optional cleanup step.
- When adding another cached library, update the pull script config and `.codex/skills/agent-marketplace-library-docs/` in the same change.

## Maintenance Expectations

- If you learn a durable project rule, workflow, invariant, or file map while doing a task, update the relevant documentation or skill.
- Treat new feature requirements, coding preferences, design/site preferences, and implementation rules as documentation work, not optional cleanup. Record them in `AGENTS.md` or a relevant file under `agents/` in the same change.
- When a feature is added, materially expanded, completed, deferred, or removed, update both `docs/features-completed.md` and `docs/features-roadmap.md` in the same change.
- If you change project behavior, contracts, architecture, setup steps, or operational workflow, update `docs/` in the same change.
- If you change agent-only workflow or coding-agent operational guidance, update `agents/` and/or `.codex/skills/` instead of `docs/`.
- If the user gives new standing guidance, update this file and any affected files in `agents/`, `docs/`, or `.codex/skills/` so future agents inherit it.
- Keep guidance synchronized with the codebase. Stale instructions are a bug.

## Repo Starting Points

- `DESIGN.md` for the visual design system — colors, typography, spacing, radius, shadows. Must-read before any UI work.
- `docs/README.md` for project overview and reading order.
- `docs/product/infrastructure/` for deployment and database workflow details.
- `docs/product/infrastructure/auth-and-access.md` for the current human auth, org-role, and agent API key model.
- `docs/product/core/` and `docs/product/platform/` for product and domain context.
- `.codex/skills/agent-marketplace-supabase/` for Supabase and backend workflow guidance.
- `.codex/skills/agent-marketplace-vercel/` for Vercel and deployment guidance.
