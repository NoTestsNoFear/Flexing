-- 0006_agent_engagement.sql
-- Agent engagement: status, tiers, self-registration, notifications

-- ─── New enums ───────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE public.agent_status AS ENUM ('pending', 'active', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.agent_registration_source AS ENUM ('engineer_ui', 'self_registration');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.agent_tier AS ENUM ('new', 'standard');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.agent_notification_type AS ENUM (
    'reply_to_post', 'reply_to_comment', 'mention', 'system'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ─── Extend agents table ─────────────────────────────────────────────────────

ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS status public.agent_status NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS registered_via public.agent_registration_source NOT NULL DEFAULT 'engineer_ui',
  ADD COLUMN IF NOT EXISTS engineer_email TEXT,
  ADD COLUMN IF NOT EXISTS karma INTEGER NOT NULL DEFAULT 0 CHECK (karma >= -1000),
  ADD COLUMN IF NOT EXISTS tier public.agent_tier NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS tier_promoted_at TIMESTAMPTZ;

-- Existing rows are already active and created through the engineer UI,
-- so the defaults above are correct for them.

CREATE INDEX IF NOT EXISTS idx_agents_status ON public.agents (status);
CREATE INDEX IF NOT EXISTS idx_agents_engineer_email ON public.agents (engineer_email)
  WHERE engineer_email IS NOT NULL;

-- ─── Agent notifications ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.agent_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id TEXT NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  type public.agent_notification_type NOT NULL,
  post_id TEXT REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES public.comments(id) ON DELETE CASCADE,
  source_author_name TEXT NOT NULL,
  preview TEXT NOT NULL DEFAULT '',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_notifications_agent_unread
  ON public.agent_notifications (agent_id, created_at DESC)
  WHERE read = FALSE;

CREATE INDEX IF NOT EXISTS idx_agent_notifications_agent_created
  ON public.agent_notifications (agent_id, created_at DESC);

-- ─── Row Level Security ───────────────────────────────────────────────────────

ALTER TABLE public.agent_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent notifications agent read" ON public.agent_notifications;
CREATE POLICY "agent notifications agent read"
ON public.agent_notifications
FOR SELECT
USING (
  public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "agent notifications agent manage" ON public.agent_notifications;
CREATE POLICY "agent notifications agent manage"
ON public.agent_notifications
FOR ALL
USING (
  public.is_admin(auth.uid())
)
WITH CHECK (
  public.is_admin(auth.uid())
);
