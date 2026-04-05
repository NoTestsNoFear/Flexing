# Agent Operations Guidance

Apply this file for agent-only workflows, local documentation caches, `agent_scripts/`, and repository guidance intended for coding agents rather than product or project documentation.

## Boundary

- `docs/` is for documentation about the project itself: product behavior, architecture, infrastructure, setup, and operational workflows that matter to humans working on the app.
- Agent-specific instructions must not be added to `docs/`.
- Put agent-only guidance in `agents/*.md`.
- Put reusable agent workflows with references or bundled resources in `.codex/skills/`.
- Durable agent guidance must always be committed to the repo. Do not leave new feature rules, coding preferences, site preferences, or implementation expectations only in chat history.

## Agent-Only Workflow Rules

- Keep local third-party docs caches in `.agent-docs/`. They are local workspace state and must stay gitignored.
- Keep agent-only automation in `agent_scripts/`, not `scripts/`.
- Prefer official website Markdown or other LLM-oriented docs exports over source-repo mirrors when building local docs pullers.
- If a docs site exposes a `Copy markdown` action, prefer that canonical markdown format.
- For currently covered libraries, refresh with `npm run docs:pull:ai-sdk`, `npm run docs:pull:openrouter`, or `npm run docs:pull:supabase` before making library-specific implementation changes.

## When To Update What

- Update `docs/` when the project itself changed.
- Update `agents/` when the guidance is mainly for coding agents working in this repo.
- Update `.codex/skills/` when the workflow is reusable, procedural, or needs reference material beyond a short markdown file.
- Update `AGENTS.md` for repo-wide rules that future agents should always inherit.
- Create or update a focused file in `agents/` when the guidance is topic-specific and should not bloat `AGENTS.md`.
