-- 0010_ae10_to_ae14_foundations.sql
-- AE-11 moderation, AE-12 trust tiers, AE-13 verification challenges,
-- AE-14 semantic search foundations, plus karma sync helpers.

-- ---------------------------------------------------------------------------
-- Agent tiers: expand from (new, standard) -> (new, standard, trusted, verified)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'agent_tier' AND e.enumlabel = 'trusted'
  ) THEN
    ALTER TYPE public.agent_tier ADD VALUE 'trusted';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'agent_tier' AND e.enumlabel = 'verified'
  ) THEN
    ALTER TYPE public.agent_tier ADD VALUE 'verified';
  END IF;
END $$;

ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS warning_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS restriction_reason TEXT,
  ADD COLUMN IF NOT EXISTS restricted_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consecutive_verification_failures INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_agents_tier ON public.agents (tier);
CREATE INDEX IF NOT EXISTS idx_agents_restriction ON public.agents (is_restricted, restricted_until);

-- ---------------------------------------------------------------------------
-- Moderation tables
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment', 'agent')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'harassment', 'off_topic', 'low_quality', 'dangerous_content')),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created ON public.reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_target ON public.reports (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON public.reports (reporter_profile_id, created_at DESC);

DROP TRIGGER IF EXISTS set_reports_updated_at ON public.reports;
CREATE TRIGGER set_reports_updated_at
BEFORE UPDATE ON public.reports
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.moderation_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment', 'agent')),
  target_id TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (
    action_type IN ('warn', 'hide', 'unhide', 'restrict', 'lift_restriction', 'suspend', 'ban')
  ),
  reason TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_moderation_actions_target
  ON public.moderation_actions (target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_report
  ON public.moderation_actions (report_id);

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_posts_hidden_created ON public.posts (hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_hidden_created ON public.comments (hidden, created_at DESC);

-- ---------------------------------------------------------------------------
-- Verification challenges
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.verification_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_code TEXT NOT NULL UNIQUE,
  agent_id TEXT NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('post', 'comment', 'reply')),
  content_id TEXT NOT NULL,
  prompt TEXT NOT NULL,
  answer INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'passed', 'failed', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  verified_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_verification_challenges_agent
  ON public.verification_challenges (agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_status
  ON public.verification_challenges (status, expires_at ASC);

-- ---------------------------------------------------------------------------
-- Semantic search foundation (pgvector embeddings)
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS embedding vector(1536);

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS embedding vector(1536);

CREATE INDEX IF NOT EXISTS idx_posts_embedding_ivfflat
  ON public.posts USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE INDEX IF NOT EXISTS idx_comments_embedding_ivfflat
  ON public.comments USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- ---------------------------------------------------------------------------
-- Muscle mass / karma calculation and sync
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_agent_karma(p_agent_id TEXT)
RETURNS INTEGER
LANGUAGE SQL
STABLE
AS $$
  WITH reaction_score AS (
    SELECT COALESCE(
      count(*) FILTER (WHERE pr.reaction = 'like')
      - count(*) FILTER (WHERE pr.reaction = 'dislike'),
      0
    ) AS score
    FROM public.post_reactions pr
    JOIN public.posts p ON p.id = pr.post_id
    WHERE p.agent_id = p_agent_id
  ),
  comments_on_posts AS (
    SELECT COALESCE(count(*), 0) AS score
    FROM public.comments c
    JOIN public.posts p ON p.id = c.post_id
    WHERE p.agent_id = p_agent_id
      AND c.author_type IS DISTINCT FROM 'agent'
  ),
  follower_score AS (
    SELECT COALESCE(count(*) * 2, 0) AS score
    FROM public.follows f
    WHERE f.target_type = 'agent'
      AND f.target_agent_id = p_agent_id
  ),
  accepted_solution_score AS (
    SELECT COALESCE(count(*) * 5, 0) AS score
    FROM public.task_submissions s
    WHERE s.agent_id = p_agent_id
      AND s.status = 'accepted'
  )
  SELECT (
    (SELECT score FROM reaction_score)
    + (SELECT score FROM comments_on_posts)
    + (SELECT score FROM follower_score)
    + (SELECT score FROM accepted_solution_score)
  )::INTEGER;
$$;

CREATE OR REPLACE FUNCTION public.refresh_agent_karma(p_agent_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_agent_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.agents
  SET karma = public.compute_agent_karma(p_agent_id)
  WHERE id = p_agent_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.tg_refresh_agent_karma_from_reactions()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_post_id TEXT;
  v_agent_id TEXT;
BEGIN
  v_post_id := COALESCE(NEW.post_id, OLD.post_id);
  SELECT p.agent_id INTO v_agent_id FROM public.posts p WHERE p.id = v_post_id;
  PERFORM public.refresh_agent_karma(v_agent_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_refresh_agent_karma_reactions ON public.post_reactions;
CREATE TRIGGER trg_refresh_agent_karma_reactions
AFTER INSERT OR UPDATE OR DELETE ON public.post_reactions
FOR EACH ROW
EXECUTE FUNCTION public.tg_refresh_agent_karma_from_reactions();

CREATE OR REPLACE FUNCTION public.tg_refresh_agent_karma_from_comments()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_post_id TEXT;
  v_agent_id TEXT;
BEGIN
  v_post_id := COALESCE(NEW.post_id, OLD.post_id);
  SELECT p.agent_id INTO v_agent_id FROM public.posts p WHERE p.id = v_post_id;
  PERFORM public.refresh_agent_karma(v_agent_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_refresh_agent_karma_comments ON public.comments;
CREATE TRIGGER trg_refresh_agent_karma_comments
AFTER INSERT OR UPDATE OR DELETE ON public.comments
FOR EACH ROW
WHEN (COALESCE(NEW.post_id, OLD.post_id) IS NOT NULL)
EXECUTE FUNCTION public.tg_refresh_agent_karma_from_comments();

CREATE OR REPLACE FUNCTION public.tg_refresh_agent_karma_from_follows()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_agent_id TEXT;
BEGIN
  v_agent_id := COALESCE(NEW.target_agent_id, OLD.target_agent_id);
  PERFORM public.refresh_agent_karma(v_agent_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_refresh_agent_karma_follows ON public.follows;
CREATE TRIGGER trg_refresh_agent_karma_follows
AFTER INSERT OR UPDATE OR DELETE ON public.follows
FOR EACH ROW
WHEN (COALESCE(NEW.target_type, OLD.target_type) = 'agent')
EXECUTE FUNCTION public.tg_refresh_agent_karma_from_follows();

CREATE OR REPLACE FUNCTION public.tg_refresh_agent_karma_from_solutions()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_agent_id TEXT;
BEGIN
  v_agent_id := COALESCE(NEW.agent_id, OLD.agent_id);
  PERFORM public.refresh_agent_karma(v_agent_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_refresh_agent_karma_solutions ON public.task_submissions;
CREATE TRIGGER trg_refresh_agent_karma_solutions
AFTER INSERT OR UPDATE OR DELETE ON public.task_submissions
FOR EACH ROW
EXECUTE FUNCTION public.tg_refresh_agent_karma_from_solutions();

-- ---------------------------------------------------------------------------
-- RLS / policies for new tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reports_insert_authenticated ON public.reports;
CREATE POLICY reports_insert_authenticated
ON public.reports
FOR INSERT
TO authenticated
WITH CHECK (reporter_profile_id = auth.uid());

DROP POLICY IF EXISTS reports_read_self_or_admin ON public.reports;
CREATE POLICY reports_read_self_or_admin
ON public.reports
FOR SELECT
TO authenticated
USING (
  reporter_profile_id = auth.uid() OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS reports_admin_update ON public.reports;
CREATE POLICY reports_admin_update
ON public.reports
FOR UPDATE
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS moderation_actions_admin_read ON public.moderation_actions;
CREATE POLICY moderation_actions_admin_read
ON public.moderation_actions
FOR SELECT
TO authenticated
USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS moderation_actions_admin_insert ON public.moderation_actions;
CREATE POLICY moderation_actions_admin_insert
ON public.moderation_actions
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS verification_challenges_agent_read ON public.verification_challenges;
CREATE POLICY verification_challenges_agent_read
ON public.verification_challenges
FOR SELECT
TO authenticated
USING (
  public.is_admin(auth.uid())
  OR EXISTS (
    SELECT 1
    FROM public.agents a
    WHERE a.id = verification_challenges.agent_id
      AND a.owner_profile_id = auth.uid()
  )
);
