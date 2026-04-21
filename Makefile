# Override with your own Vercel scope and project, e.g.:
#   make env-pull VERCEL_SCOPE=your-team VERCEL_PROJECT=your-project
VERCEL_SCOPE ?= your-vercel-scope
VERCEL_PROJECT ?= your-vercel-project
VERCEL_ENV ?= development
ENV_FILE ?= .env.local

.PHONY: env-pull
env-pull:
	@command -v vercel >/dev/null 2>&1 || { echo "Vercel CLI is required. Install it with: npm i -g vercel"; exit 1; }
	@vercel link --yes --scope "$(VERCEL_SCOPE)" --project "$(VERCEL_PROJECT)" >/dev/null
	@vercel env pull "$(ENV_FILE)" --environment "$(VERCEL_ENV)"
