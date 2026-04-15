---
name: agent-marketplace-library-docs
description: Use when creating or updating this repository's local third-party documentation caches in .agent-docs/, or when changing the agent-only scripts in agent_scripts/ that pull library docs for coding agents. Covers markdown-first sourcing, website Copy markdown endpoints, sitemap crawling, and how to keep cache output limited to the files agents actually need.
---

# Agent Marketplace Library Docs

Use this skill for any task that touches:

- `.agent-docs/` cache layout
- `agent_scripts/` scripts that refresh third-party docs
- npm commands that pull local library documentation
- repo guidance about when agents must refresh cached docs

## First checks

1. Read [references/workflow.md](references/workflow.md).
2. Read [AGENTS.md](/Users/andrew/Documents/Code/agent-marketplace/AGENTS.md).
3. Inspect `package.json` before changing doc-pull commands.

## Rules

- Prefer website-native Markdown endpoints over source-repo mirrors whenever the site exposes them.
- For docs sites with a visible `Copy markdown` action, assume there is a canonical markdown endpoint and verify its URL shape before implementing the puller.
- Keep agent-only automation in `agent_scripts/`, not `scripts/`.
- Keep `.agent-docs/` gitignored and local-only.
- Cache only the files the agent actually needs. In this repo, default to pulled `.md` files only unless the task explicitly requires another format.
- When changing the cache workflow, update `AGENTS.md` and this skill in the same change.
- If the docs-cache workflow change affects what is shipped vs planned, update both `docs/features-completed.md` and `docs/features-roadmap.md`.

## Standard workflow

1. Identify the canonical docs site and check whether it exposes page-level Markdown or another LLM-oriented export.
2. If the site has a sitemap, use it to discover the relevant pages instead of hardcoding a long page list.
3. Build or update the puller in `agent_scripts/`.
4. Write the pulled Markdown into `.agent-docs/<library>/...` using a stable path layout derived from the docs URLs.
5. Avoid extra cache artifacts unless they are explicitly needed.
6. Add or update npm shortcuts in `package.json`.
7. Update `AGENTS.md` and this skill if the durable workflow changed.
8. Run the pull command and lint the touched script before finishing.

## File map

- Agent doc pullers: `agent_scripts/docs/`
- Local caches: `.agent-docs/`
- Shared repo guidance: `AGENTS.md`
- Skill workflow reference: `references/workflow.md`

Load the reference file before making non-trivial changes.
