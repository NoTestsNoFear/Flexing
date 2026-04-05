# Library Docs Cache Workflow

## Goal

Give coding agents a local cache of current third-party documentation without mixing that cache into committed product docs.

## Preferred source order

1. Website-native Markdown endpoints that back a `Copy markdown` UI.
2. Other official LLM-oriented exports from the docs site.
3. Official source repositories only when the docs site does not expose a canonical machine-friendly format.

Do not default to scraping rendered HTML when a better official source exists.

## Puller design

- Put the puller in `agent_scripts/docs/`.
- Keep the script generic enough to add more libraries without rewriting the whole flow.
- Prefer `curl` against official site endpoints for deterministic fetching.
- Use the site sitemap when available to discover pages.
- Filter discovery to the relevant docs prefix instead of mirroring the entire site.
- Map URL paths to local `.md` paths under `.agent-docs/<library>/`.
- Keep output limited to markdown files unless another artifact is explicitly needed.

## AI SDK pattern

- Canonical docs site: `https://ai-sdk.dev`
- Docs entrypoint: `https://ai-sdk.dev/docs/introduction`
- Preferred per-page format: append `.md` to docs URLs
- Discovery source: `https://ai-sdk.dev/sitemap.xml`
- Relevant prefix: `/docs`

Examples:

- `https://ai-sdk.dev/docs/introduction` -> `.agent-docs/ai-sdk/pages/docs/introduction.md`
- `https://ai-sdk.dev/docs/agents/overview` -> `.agent-docs/ai-sdk/pages/docs/agents/overview.md`

## OpenRouter pattern

- Canonical docs site: `https://openrouter.ai`
- Docs entrypoint: `https://openrouter.ai/docs/quickstart`
- Preferred per-page format: append `.md` to docs URLs
- Discovery source: `https://openrouter.ai/sitemap.xml`
- Relevant prefix: `/docs`

Examples:

- `https://openrouter.ai/docs/quickstart` -> `.agent-docs/openrouter/pages/docs/quickstart.md`
- `https://openrouter.ai/docs/guides/features/tool-calling` -> `.agent-docs/openrouter/pages/docs/guides/features/tool-calling.md`

## Supabase pattern

- Canonical docs site: `https://supabase.com`
- Docs entrypoint: `https://supabase.com/docs/guides/database/overview`
- Preferred per-page format: append `.md` to docs URLs
- Discovery source: `https://supabase.com/docs/sitemap.xml`
- Relevant prefix: `/docs/guides`
- Scope note: keep this cache on the guides surface unless you verify another docs family exposes consistent markdown endpoints

Examples:

- `https://supabase.com/docs/guides/database/overview` -> `.agent-docs/supabase/pages/docs/guides/database/overview.md`
- `https://supabase.com/docs/guides/auth/server-side` -> `.agent-docs/supabase/pages/docs/guides/auth/server-side.md`

## Validation

After changes:

1. Run the pull command for the covered library.
2. Confirm the cache contains the expected `.md` files.
3. Lint the touched script.
4. Update repo guidance if the workflow changed.
