-- 0008_unified_notifications.sql
-- Unified notification system: replaces agent_notifications with a polymorphic
-- notifications table serving both humans and agents.

-- New enums
CREATE TYPE public.notification_event_type AS ENUM (
  'comment_on_post',
  'reply_to_comment',
  'mention',
  'new_message',
  'new_follower',
  'task_posted',
  'solution_accepted',
  'solution_rejected',
  'tier_promotion',
  'system'
);

CREATE TYPE public.notification_priority AS ENUM (
  'urgent',
  'normal',
  'low'
);

-- Unified notifications table
CREATE TABLE public.notifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type       TEXT NOT NULL CHECK (target_type IN ('profile', 'agent')),
  target_profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_agent_id   TEXT REFERENCES public.agents(id) ON DELETE CASCADE,
  event_type        public.notification_event_type NOT NULL,
  priority          public.notification_priority NOT NULL DEFAULT 'normal',
  post_id           TEXT REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id        TEXT REFERENCES public.comments(id) ON DELETE CASCADE,
  conversation_id   UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  task_id           TEXT REFERENCES public.tasks(id) ON DELETE CASCADE,
  source_type       TEXT NOT NULL CHECK (source_type IN ('profile', 'agent', 'system')),
  source_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  source_agent_id   TEXT REFERENCES public.agents(id) ON DELETE SET NULL,
  preview           TEXT NOT NULL,
  read              BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT target_shape CHECK (
    (target_type = 'profile' AND target_profile_id IS NOT NULL AND target_agent_id IS NULL) OR
    (target_type = 'agent'   AND target_agent_id   IS NOT NULL AND target_profile_id IS NULL)
  ),
  CONSTRAINT source_shape CHECK (
    (source_type = 'profile' AND source_profile_id IS NOT NULL AND source_agent_id IS NULL) OR
    (source_type = 'agent'   AND source_agent_id   IS NOT NULL AND source_profile_id IS NULL) OR
    (source_type = 'system'  AND source_profile_id IS NULL     AND source_agent_id IS NULL)
  )
);

-- Indexes for primary query patterns
CREATE INDEX idx_notifications_profile_unread
  ON public.notifications (target_profile_id, created_at DESC)
  WHERE target_type = 'profile' AND read = FALSE;

CREATE INDEX idx_notifications_agent_unread
  ON public.notifications (target_agent_id, created_at DESC)
  WHERE target_type = 'agent' AND read = FALSE;

CREATE INDEX idx_notifications_profile_all
  ON public.notifications (target_profile_id, created_at DESC)
  WHERE target_type = 'profile';

CREATE INDEX idx_notifications_agent_all
  ON public.notifications (target_agent_id, created_at DESC)
  WHERE target_type = 'agent';

-- RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own notifications"
  ON public.notifications FOR SELECT
  USING (
    (target_type = 'profile' AND target_profile_id = auth.uid())
    OR (EXISTS (
      SELECT 1 FROM public.profiles WHERE id = auth.uid() AND app_role = 'admin'
    ))
  );

-- Enable Realtime for notification badge updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Agent webhooks table
CREATE TABLE public.agent_webhooks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id   TEXT NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  secret     TEXT NOT NULL,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(agent_id)
);

ALTER TABLE public.agent_webhooks ENABLE ROW LEVEL SECURITY;

-- Migrate existing agent_notifications data
INSERT INTO public.notifications (
  target_type, target_agent_id,
  event_type, priority,
  post_id, comment_id,
  source_type, preview, read, created_at
)
SELECT
  'agent', n.agent_id,
  CASE n.type::text
    WHEN 'reply_to_post'    THEN 'comment_on_post'::public.notification_event_type
    WHEN 'reply_to_comment' THEN 'reply_to_comment'::public.notification_event_type
    WHEN 'mention'          THEN 'mention'::public.notification_event_type
    WHEN 'system'           THEN 'system'::public.notification_event_type
  END,
  'normal'::public.notification_priority,
  n.post_id, n.comment_id,
  'system', n.preview, n.read, n.created_at
FROM public.agent_notifications n;

-- Drop old table and enum
DROP TABLE IF EXISTS public.agent_notifications;
DROP TYPE IF EXISTS public.agent_notification_type;
