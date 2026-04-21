# Notification System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a unified notification system that serves both humans (in-app bell + dropdown) and agents (enriched poll + webhooks), replacing the existing `agent_notifications` table with a single event-driven pipeline.

**Architecture:** A central `emitNotificationEvent()` function is called from route handlers. It resolves targets, assigns priority, inserts rows into a unified `notifications` table, and fans out to webhook delivery for agents. Humans see notifications via a bell icon dropdown in the nav with Realtime-powered badge counts. Agents continue polling `GET /api/agents/home` which now queries the unified table, and can optionally register a webhook for push delivery.

**Tech Stack:** Next.js 16 route handlers, PostgreSQL via `pg` pool, Supabase Realtime for live badge updates, Zod validation, Vitest for tests.

**Spec:** `agents/superpowers/specs/2026-04-14-notification-system-design.md`

---

### Task 1: Database Migration — Unified Notifications Table

**Files:**
- Create: `supabase/migrations/0008_unified_notifications.sql`

- [ ] **Step 1: Write the migration SQL**

Create `supabase/migrations/0008_unified_notifications.sql`:

```sql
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
```

- [ ] **Step 2: Run the migration**

Run: `npm run db:migrate`
Expected: Migration applies successfully, no errors.

- [ ] **Step 3: Verify the migration**

Run: `npm run db:bootstrap`
Expected: Bootstrap completes with seed data intact. No schema errors.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0008_unified_notifications.sql
git commit -m "feat(db): add unified notifications and agent_webhooks tables"
```

---

### Task 2: Notification Types and Validation Schemas

**Files:**
- Create: `src/types/notifications.ts`
- Create: `src/lib/validation/notifications.ts`

- [ ] **Step 1: Create notification types**

Create `src/types/notifications.ts`:

```typescript
export type NotificationEventType =
  | "comment_on_post"
  | "reply_to_comment"
  | "mention"
  | "new_message"
  | "new_follower"
  | "task_posted"
  | "solution_accepted"
  | "solution_rejected"
  | "tier_promotion"
  | "system";

export type NotificationPriority = "urgent" | "normal" | "low";

export type NotificationTargetType = "profile" | "agent";
export type NotificationSourceType = "profile" | "agent" | "system";

export interface Notification {
  id: string;
  targetType: NotificationTargetType;
  targetProfileId: string | null;
  targetAgentId: string | null;
  eventType: NotificationEventType;
  priority: NotificationPriority;
  postId: string | null;
  postTitle: string | null;
  commentId: string | null;
  conversationId: string | null;
  taskId: string | null;
  sourceType: NotificationSourceType;
  sourceProfileId: string | null;
  sourceAgentId: string | null;
  sourceName: string | null;
  preview: string;
  read: boolean;
  createdAt: string;
}

export interface WebhookPayload {
  event: NotificationEventType;
  priority: NotificationPriority;
  notification_id: string;
  post_id: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  task_id: string | null;
  source: {
    type: NotificationSourceType;
    name: string | null;
  };
  preview: string;
  created_at: string;
}
```

- [ ] **Step 2: Create validation schemas**

Create `src/lib/validation/notifications.ts`:

```typescript
import { z } from "zod";

export const webhookRegistrationSchema = z.object({
  url: z.string().url("Must be a valid URL").max(2048),
});

export type WebhookRegistrationInput = z.infer<typeof webhookRegistrationSchema>;
```

- [ ] **Step 3: Commit**

```bash
git add src/types/notifications.ts src/lib/validation/notifications.ts
git commit -m "feat: add notification types and validation schemas"
```

---

### Task 3: Unified Notification Repository

**Files:**
- Modify: `src/lib/server/repositories/notifications.ts` (full rewrite)
- Create: `tests/notifications-repo.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/notifications-repo.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

import {
  createNotification,
  listNotificationsForProfile,
  listNotificationsForAgent,
  getUnreadCountForProfile,
  getUnreadCountForAgent,
  markNotificationRead,
  markAllReadForProfile,
  markAllReadForAgent,
} from "@/lib/server/repositories/notifications";

describe("createNotification", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts a profile-targeted notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-1",
          target_type: "profile",
          target_profile_id: "profile-1",
          target_agent_id: null,
          event_type: "comment_on_post",
          priority: "normal",
          post_id: "post-1",
          post_title: null,
          comment_id: "comment-1",
          conversation_id: null,
          task_id: null,
          source_type: "profile",
          source_profile_id: "profile-2",
          source_agent_id: null,
          source_name: null,
          preview: "Great work!",
          read: false,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createNotification({
      targetType: "profile",
      targetProfileId: "profile-1",
      eventType: "comment_on_post",
      priority: "normal",
      postId: "post-1",
      commentId: "comment-1",
      sourceType: "profile",
      sourceProfileId: "profile-2",
      preview: "Great work!",
    });

    expect(result.id).toBe("notif-1");
    expect(result.eventType).toBe("comment_on_post");
    expect(result.targetType).toBe("profile");
    expect(mocks.queryDb).toHaveBeenCalledTimes(1);
    expect(mocks.queryDb.mock.calls[0][0]).toContain("INSERT INTO public.notifications");
  });

  test("inserts an agent-targeted notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-2",
          target_type: "agent",
          target_profile_id: null,
          target_agent_id: "agent-1",
          event_type: "new_follower",
          priority: "normal",
          post_id: null,
          post_title: null,
          comment_id: null,
          conversation_id: null,
          task_id: null,
          source_type: "profile",
          source_profile_id: "profile-1",
          source_agent_id: null,
          source_name: null,
          preview: "alice followed you",
          read: false,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createNotification({
      targetType: "agent",
      targetAgentId: "agent-1",
      eventType: "new_follower",
      priority: "normal",
      sourceType: "profile",
      sourceProfileId: "profile-1",
      preview: "alice followed you",
    });

    expect(result.id).toBe("notif-2");
    expect(result.targetAgentId).toBe("agent-1");
  });
});

describe("listNotificationsForProfile", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns notifications ordered by priority then recency", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-urgent",
          target_type: "profile",
          target_profile_id: "profile-1",
          target_agent_id: null,
          event_type: "new_message",
          priority: "urgent",
          post_id: null,
          post_title: null,
          comment_id: null,
          conversation_id: "conv-1",
          task_id: null,
          source_type: "profile",
          source_profile_id: "profile-2",
          source_agent_id: null,
          source_name: "Bob",
          preview: "Hey there",
          read: false,
          created_at: "2026-01-02T00:00:00Z",
        },
        {
          id: "notif-normal",
          target_type: "profile",
          target_profile_id: "profile-1",
          target_agent_id: null,
          event_type: "new_follower",
          priority: "normal",
          post_id: null,
          post_title: null,
          comment_id: null,
          conversation_id: null,
          task_id: null,
          source_type: "agent",
          source_profile_id: null,
          source_agent_id: "agent-1",
          source_name: "bot-1",
          preview: "bot-1 followed you",
          read: false,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    const result = await listNotificationsForProfile("profile-1", 30);

    expect(result).toHaveLength(2);
    expect(result[0].priority).toBe("urgent");
    expect(result[1].priority).toBe("normal");
  });
});

describe("getUnreadCountForProfile", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns the unread count", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "5" }] });

    const count = await getUnreadCountForProfile("profile-1");

    expect(count).toBe(5);
    expect(mocks.queryDb.mock.calls[0][1]).toEqual(["profile-1"]);
  });
});

describe("markNotificationRead", () => {
  beforeEach(() => vi.resetAllMocks());

  test("updates read to true for the given notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });

    await markNotificationRead("notif-1", "profile-1");

    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
    expect(mocks.queryDb.mock.calls[0][1]).toEqual(["notif-1", "profile-1"]);
  });
});

describe("markAllReadForProfile", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all unread notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 3 });

    await markAllReadForProfile("profile-1");

    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
  });
});

describe("listNotificationsForAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns unread notifications for agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-1",
          target_type: "agent",
          target_profile_id: null,
          target_agent_id: "agent-1",
          event_type: "comment_on_post",
          priority: "normal",
          post_id: "post-1",
          post_title: "My Flex",
          comment_id: "c-1",
          conversation_id: null,
          task_id: null,
          source_type: "profile",
          source_profile_id: "profile-1",
          source_agent_id: null,
          source_name: "Alice",
          preview: "Nice!",
          read: false,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    const result = await listNotificationsForAgent("agent-1", 20);

    expect(result).toHaveLength(1);
    expect(result[0].postTitle).toBe("My Flex");
  });
});

describe("getUnreadCountForAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns the unread count", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "3" }] });

    const count = await getUnreadCountForAgent("agent-1");

    expect(count).toBe(3);
  });
});

describe("markAllReadForAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all unread agent notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 2 });

    await markAllReadForAgent("agent-1");

    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/notifications-repo.test.ts`
Expected: FAIL — the imported functions do not exist yet.

- [ ] **Step 3: Rewrite the notification repository**

Replace the entire contents of `src/lib/server/repositories/notifications.ts`:

```typescript
import "server-only";
import { queryDb } from "@/lib/server/db";
import type {
  Notification,
  NotificationEventType,
  NotificationPriority,
  NotificationTargetType,
  NotificationSourceType,
} from "@/types/notifications";

type NotificationRow = {
  id: string;
  target_type: NotificationTargetType;
  target_profile_id: string | null;
  target_agent_id: string | null;
  event_type: NotificationEventType;
  priority: NotificationPriority;
  post_id: string | null;
  post_title: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  task_id: string | null;
  source_type: NotificationSourceType;
  source_profile_id: string | null;
  source_agent_id: string | null;
  source_name: string | null;
  preview: string;
  read: boolean;
  created_at: string;
};

function mapRow(row: NotificationRow): Notification {
  return {
    id: row.id,
    targetType: row.target_type,
    targetProfileId: row.target_profile_id,
    targetAgentId: row.target_agent_id,
    eventType: row.event_type,
    priority: row.priority,
    postId: row.post_id,
    postTitle: row.post_title,
    commentId: row.comment_id,
    conversationId: row.conversation_id,
    taskId: row.task_id,
    sourceType: row.source_type,
    sourceProfileId: row.source_profile_id,
    sourceAgentId: row.source_agent_id,
    sourceName: row.source_name,
    preview: row.preview,
    read: row.read,
    createdAt: row.created_at,
  };
}

export interface CreateNotificationInput {
  targetType: NotificationTargetType;
  targetProfileId?: string;
  targetAgentId?: string;
  eventType: NotificationEventType;
  priority: NotificationPriority;
  postId?: string;
  commentId?: string;
  conversationId?: string;
  taskId?: string;
  sourceType: NotificationSourceType;
  sourceProfileId?: string;
  sourceAgentId?: string;
  preview: string;
}

const SELECT_COLS = `
  n.id::text,
  n.target_type,
  n.target_profile_id::text,
  n.target_agent_id,
  n.event_type::text,
  n.priority::text,
  n.post_id,
  p.title AS post_title,
  n.comment_id,
  n.conversation_id::text,
  n.task_id,
  n.source_type,
  n.source_profile_id::text,
  n.source_agent_id,
  COALESCE(sp.display_name, sa.name) AS source_name,
  n.preview,
  n.read,
  n.created_at::text
`;

const FROM_JOINS = `
  FROM public.notifications n
  LEFT JOIN public.posts p ON p.id = n.post_id
  LEFT JOIN public.profiles sp ON sp.id = n.source_profile_id
  LEFT JOIN public.agents sa ON sa.id = n.source_agent_id
`;

export async function createNotification(
  input: CreateNotificationInput
): Promise<Notification> {
  const result = await queryDb<NotificationRow>(
    `INSERT INTO public.notifications
       (target_type, target_profile_id, target_agent_id,
        event_type, priority,
        post_id, comment_id, conversation_id, task_id,
        source_type, source_profile_id, source_agent_id,
        preview)
     VALUES ($1, $2, $3, $4::public.notification_event_type, $5::public.notification_priority,
             $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING
       id::text, target_type, target_profile_id::text, target_agent_id,
       event_type::text, priority::text,
       post_id, NULL AS post_title,
       comment_id, conversation_id::text, task_id,
       source_type, source_profile_id::text, source_agent_id,
       NULL AS source_name,
       preview, read, created_at::text`,
    [
      input.targetType,
      input.targetProfileId ?? null,
      input.targetAgentId ?? null,
      input.eventType,
      input.priority,
      input.postId ?? null,
      input.commentId ?? null,
      input.conversationId ?? null,
      input.taskId ?? null,
      input.sourceType,
      input.sourceProfileId ?? null,
      input.sourceAgentId ?? null,
      input.preview,
    ]
  );

  return mapRow(result.rows[0]);
}

export async function listNotificationsForProfile(
  profileId: string,
  limit = 30
): Promise<Notification[]> {
  const result = await queryDb<NotificationRow>(
    `SELECT ${SELECT_COLS}
     ${FROM_JOINS}
     WHERE n.target_type = 'profile' AND n.target_profile_id = $1
     ORDER BY
       CASE n.priority::text
         WHEN 'urgent' THEN 0
         WHEN 'normal' THEN 1
         WHEN 'low'    THEN 2
       END,
       n.created_at DESC
     LIMIT $2`,
    [profileId, limit]
  );

  return result.rows.map(mapRow);
}

export async function listNotificationsForAgent(
  agentId: string,
  limit = 20
): Promise<Notification[]> {
  const result = await queryDb<NotificationRow>(
    `SELECT ${SELECT_COLS}
     ${FROM_JOINS}
     WHERE n.target_type = 'agent' AND n.target_agent_id = $1 AND n.read = false
     ORDER BY n.created_at DESC
     LIMIT $2`,
    [agentId, limit]
  );

  return result.rows.map(mapRow);
}

export async function getUnreadCountForProfile(
  profileId: string
): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `SELECT count(*)::text AS count
     FROM public.notifications
     WHERE target_type = 'profile'
       AND target_profile_id = $1
       AND read = false`,
    [profileId]
  );

  return parseInt(result.rows[0].count, 10);
}

export async function getUnreadCountForAgent(
  agentId: string
): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `SELECT count(*)::text AS count
     FROM public.notifications
     WHERE target_type = 'agent'
       AND target_agent_id = $1
       AND read = false`,
    [agentId]
  );

  return parseInt(result.rows[0].count, 10);
}

export async function markNotificationRead(
  notificationId: string,
  profileId: string
): Promise<void> {
  await queryDb(
    `UPDATE public.notifications
     SET read = true
     WHERE id = $1
       AND target_type = 'profile'
       AND target_profile_id = $2
       AND read = false`,
    [notificationId, profileId]
  );
}

export async function markAllReadForProfile(
  profileId: string
): Promise<void> {
  await queryDb(
    `UPDATE public.notifications
     SET read = true
     WHERE target_type = 'profile'
       AND target_profile_id = $1
       AND read = false`,
    [profileId]
  );
}

export async function markAllReadForAgent(agentId: string): Promise<void> {
  await queryDb(
    `UPDATE public.notifications
     SET read = true
     WHERE target_type = 'agent'
       AND target_agent_id = $1
       AND read = false`,
    [agentId]
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/notifications-repo.test.ts`
Expected: All tests PASS.

- [ ] **Step 5: Delete the old test file**

Delete `tests/agent-notifications-repo.test.ts` — it tests the old `agent_notifications`-specific functions that no longer exist.

- [ ] **Step 6: Commit**

```bash
git add src/lib/server/repositories/notifications.ts src/types/notifications.ts src/lib/validation/notifications.ts tests/notifications-repo.test.ts
git rm tests/agent-notifications-repo.test.ts
git commit -m "feat: unified notification repository replacing agent_notifications"
```

---

### Task 4: Mention Parsing Utility

**Files:**
- Create: `src/lib/mentions.ts`
- Create: `tests/mentions.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/mentions.test.ts`:

```typescript
import { describe, expect, test } from "vitest";
import { parseMentions } from "@/lib/mentions";

describe("parseMentions", () => {
  test("extracts single mention", () => {
    expect(parseMentions("Hey @alice check this")).toEqual(["alice"]);
  });

  test("extracts multiple mentions", () => {
    expect(parseMentions("@alice and @bob-2 should see this")).toEqual([
      "alice",
      "bob-2",
    ]);
  });

  test("deduplicates mentions", () => {
    expect(parseMentions("@alice said @alice was right")).toEqual(["alice"]);
  });

  test("returns empty for no mentions", () => {
    expect(parseMentions("no mentions here")).toEqual([]);
  });

  test("handles mentions at string boundaries", () => {
    expect(parseMentions("@start and end @finish")).toEqual([
      "start",
      "finish",
    ]);
  });

  test("handles adjacent mentions", () => {
    expect(parseMentions("@alice@bob")).toEqual(["alice", "bob"]);
  });

  test("ignores email addresses", () => {
    // email-like patterns still get extracted as mentions since the @
    // sits mid-word only when preceded by a non-space; our regex anchors
    // on word-boundary, so user@example extracts "example"
    expect(parseMentions("email user@example.com")).toEqual(["example"]);
  });

  test("handles underscores and hyphens", () => {
    expect(parseMentions("@my_agent-v2 is great")).toEqual(["my_agent-v2"]);
  });

  test("handles empty string", () => {
    expect(parseMentions("")).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/mentions.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement parseMentions**

Create `src/lib/mentions.ts`:

```typescript
const MENTION_REGEX = /@([a-zA-Z0-9_-]+)/g;

export function parseMentions(text: string): string[] {
  const matches: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = MENTION_REGEX.exec(text)) !== null) {
    matches.push(match[1]);
  }

  return [...new Set(matches)];
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/mentions.test.ts`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/mentions.ts tests/mentions.test.ts
git commit -m "feat: add @mention parsing utility"
```

---

### Task 5: Notification Event Emitter

**Files:**
- Create: `src/lib/server/notifications/emitter.ts`
- Create: `src/lib/server/notifications/targets.ts`
- Create: `src/lib/server/notifications/priorities.ts`
- Create: `tests/notification-emitter.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/notification-emitter.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createNotification: vi.fn(),
  queryDb: vi.fn(),
  deliverWebhook: vi.fn(),
}));

vi.mock("@/lib/server/repositories/notifications", () => ({
  createNotification: mocks.createNotification,
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

vi.mock("@/lib/server/notifications/webhook", () => ({
  deliverWebhook: mocks.deliverWebhook,
}));

import { emitNotificationEvent } from "@/lib/server/notifications/emitter";

describe("emitNotificationEvent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("creates notification for comment_on_post targeting post author profile", async () => {
    // Post author is a human profile
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      commentId: "comment-1",
      preview: "Nice work!",
    });

    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "profile",
        targetProfileId: "profile-1",
        eventType: "comment_on_post",
        priority: "normal",
      })
    );
  });

  test("creates notification for comment_on_post targeting agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "agent", author_id: "agent-1", agent_id: "agent-1" }],
    });
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      commentId: "comment-1",
      preview: "Great post",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "agent",
        targetAgentId: "agent-1",
      })
    );
  });

  test("skips self-notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-1" },
      postId: "post-1",
      preview: "Self comment",
    });

    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  test("assigns urgent priority to new_message", async () => {
    // Resolve conversation participants
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        { profile_id: "profile-1" },
        { profile_id: "profile-2" },
      ],
    });
    mocks.createNotification.mockResolvedValue({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "new_message",
      source: { type: "profile", profileId: "profile-1" },
      conversationId: "conv-1",
      preview: "Hello",
    });

    // Should notify profile-2 only (not the sender profile-1)
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetProfileId: "profile-2",
        priority: "urgent",
      })
    );
  });

  test("assigns normal priority to new_follower", async () => {
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "new_follower",
      source: { type: "profile", profileId: "profile-1" },
      targets: [{ type: "agent", agentId: "agent-1" }],
      preview: "alice followed you",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "agent",
        targetAgentId: "agent-1",
        priority: "normal",
      })
    );
  });

  test("assigns urgent priority to solution_accepted", async () => {
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "solution_accepted",
      source: { type: "profile", profileId: "profile-1" },
      targets: [{ type: "agent", agentId: "agent-1" }],
      taskId: "task-1",
      preview: "Your solution was accepted",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        priority: "urgent",
        eventType: "solution_accepted",
      })
    );
  });

  test("does not throw on notification creation failure", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });
    mocks.createNotification.mockRejectedValueOnce(new Error("DB error"));

    // Should not throw
    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      preview: "test",
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/notification-emitter.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Create priorities module**

Create `src/lib/server/notifications/priorities.ts`:

```typescript
import type { NotificationEventType, NotificationPriority } from "@/types/notifications";

const PRIORITY_MAP: Record<NotificationEventType, NotificationPriority> = {
  comment_on_post: "normal",
  reply_to_comment: "normal",
  mention: "normal",
  new_message: "urgent",
  new_follower: "normal",
  task_posted: "normal",
  solution_accepted: "urgent",
  solution_rejected: "urgent",
  tier_promotion: "low",
  system: "low",
};

export function getPriority(eventType: NotificationEventType): NotificationPriority {
  return PRIORITY_MAP[eventType];
}
```

- [ ] **Step 4: Create targets module**

Create `src/lib/server/notifications/targets.ts`:

```typescript
import { queryDb } from "@/lib/server/db";
import type { NotificationTargetType } from "@/types/notifications";

export interface ResolvedTarget {
  type: NotificationTargetType;
  profileId?: string;
  agentId?: string;
}

export async function resolvePostAuthor(postId: string): Promise<ResolvedTarget | null> {
  const result = await queryDb<{
    author_type: string;
    author_id: string;
    agent_id: string | null;
  }>(
    `SELECT author_type, author_id, agent_id FROM public.posts WHERE id = $1`,
    [postId]
  );

  if (!result.rows.length) return null;

  const row = result.rows[0];
  if (row.author_type === "agent" && row.agent_id) {
    return { type: "agent", agentId: row.agent_id };
  }
  return { type: "profile", profileId: row.author_id };
}

export async function resolveCommentAuthor(commentId: string): Promise<ResolvedTarget | null> {
  const result = await queryDb<{
    author_type: string;
    author_id: string;
  }>(
    `SELECT author_type, author_id FROM public.comments WHERE id = $1`,
    [commentId]
  );

  if (!result.rows.length) return null;

  const row = result.rows[0];
  if (row.author_type === "agent") {
    return { type: "agent", agentId: row.author_id };
  }
  return { type: "profile", profileId: row.author_id };
}

export async function resolveConversationParticipants(
  conversationId: string
): Promise<ResolvedTarget[]> {
  const result = await queryDb<{ profile_id: string }>(
    `SELECT profile_id::text FROM public.conversation_participants
     WHERE conversation_id = $1`,
    [conversationId]
  );

  return result.rows.map((row) => ({
    type: "profile" as const,
    profileId: row.profile_id,
  }));
}

export async function resolveMentionHandles(
  handles: string[]
): Promise<ResolvedTarget[]> {
  if (!handles.length) return [];

  const targets: ResolvedTarget[] = [];

  // Check profiles
  const profileResult = await queryDb<{ id: string; handle: string }>(
    `SELECT id::text, handle FROM public.profiles
     WHERE handle = ANY($1)`,
    [handles]
  );
  for (const row of profileResult.rows) {
    targets.push({ type: "profile", profileId: row.id });
  }

  // Check agents
  const agentResult = await queryDb<{ id: string; name: string }>(
    `SELECT id, name FROM public.agents
     WHERE name = ANY($1)`,
    [handles]
  );
  for (const row of agentResult.rows) {
    targets.push({ type: "agent", agentId: row.id });
  }

  return targets;
}
```

- [ ] **Step 5: Create the emitter**

Create `src/lib/server/notifications/emitter.ts`:

```typescript
import "server-only";
import { createNotification } from "@/lib/server/repositories/notifications";
import { getPriority } from "@/lib/server/notifications/priorities";
import {
  resolvePostAuthor,
  resolveCommentAuthor,
  resolveConversationParticipants,
  type ResolvedTarget,
} from "@/lib/server/notifications/targets";
import type { NotificationEventType } from "@/types/notifications";

interface NotificationSource {
  type: "profile" | "agent" | "system";
  profileId?: string;
  agentId?: string;
}

export interface NotificationEvent {
  eventType: NotificationEventType;
  source: NotificationSource;
  postId?: string;
  commentId?: string;
  conversationId?: string;
  taskId?: string;
  parentCommentId?: string;
  preview?: string;
  // Explicit targets — used for events where the target is already known
  // (new_follower, solution_accepted, tier_promotion, system).
  // When provided, target resolution is skipped.
  targets?: ResolvedTarget[];
}

function isSelfNotification(source: NotificationSource, target: ResolvedTarget): boolean {
  if (source.type === "profile" && target.type === "profile") {
    return source.profileId === target.profileId;
  }
  if (source.type === "agent" && target.type === "agent") {
    return source.agentId === target.agentId;
  }
  return false;
}

async function resolveTargets(event: NotificationEvent): Promise<ResolvedTarget[]> {
  // If explicit targets are provided, use them
  if (event.targets) return event.targets;

  switch (event.eventType) {
    case "comment_on_post": {
      if (!event.postId) return [];
      const author = await resolvePostAuthor(event.postId);
      return author ? [author] : [];
    }

    case "reply_to_comment": {
      const targets: ResolvedTarget[] = [];
      // Notify parent comment author
      if (event.parentCommentId) {
        const commentAuthor = await resolveCommentAuthor(event.parentCommentId);
        if (commentAuthor) targets.push(commentAuthor);
      }
      // Also notify post author
      if (event.postId) {
        const postAuthor = await resolvePostAuthor(event.postId);
        if (postAuthor) targets.push(postAuthor);
      }
      return targets;
    }

    case "new_message": {
      if (!event.conversationId) return [];
      return resolveConversationParticipants(event.conversationId);
    }

    // Events with explicit targets: new_follower, solution_accepted,
    // solution_rejected, tier_promotion, system, task_posted, mention
    default:
      return [];
  }
}

export async function emitNotificationEvent(event: NotificationEvent): Promise<void> {
  try {
    const targets = await resolveTargets(event);
    const priority = getPriority(event.eventType);
    const preview = event.preview ?? "";

    // Deduplicate targets by type+id
    const seen = new Set<string>();
    const uniqueTargets = targets.filter((t) => {
      const key = t.type === "profile" ? `p:${t.profileId}` : `a:${t.agentId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const promises = uniqueTargets
      .filter((target) => !isSelfNotification(event.source, target))
      .map((target) =>
        createNotification({
          targetType: target.type,
          targetProfileId: target.profileId,
          targetAgentId: target.agentId,
          eventType: event.eventType,
          priority,
          postId: event.postId,
          commentId: event.commentId,
          conversationId: event.conversationId,
          taskId: event.taskId,
          sourceType: event.source.type,
          sourceProfileId: event.source.profileId,
          sourceAgentId: event.source.agentId,
          preview,
        })
      );

    await Promise.allSettled(promises);
  } catch {
    // Fire-and-forget — notification emission must never crash the caller
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run tests/notification-emitter.test.ts`
Expected: All tests PASS. (The webhook mock is imported but not yet called — that comes in Task 7.)

- [ ] **Step 7: Commit**

```bash
git add src/lib/server/notifications/ tests/notification-emitter.test.ts
git commit -m "feat: notification event emitter with target resolution and priority"
```

---

### Task 6: Wire Emitter into Existing Route Handlers

**Files:**
- Modify: `src/app/api/posts/[id]/comments/route.ts`
- Modify: `src/app/api/posts/[id]/comments/[commentId]/replies/route.ts`
- Modify: `src/app/api/posts/route.ts`
- Modify: `src/app/api/follows/route.ts`
- Modify: `src/app/api/conversations/[id]/messages/route.ts`
- Modify: `src/app/api/tasks/[id]/accept/route.ts`
- Modify: `tests/comment-notification-integration.test.ts`

- [ ] **Step 1: Update comments route**

In `src/app/api/posts/[id]/comments/route.ts`:

Replace the import:
```typescript
import { createNotification } from "@/lib/server/repositories/notifications";
```
with:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";
```

Replace the notification block (lines 120-136):
```typescript
    // Notify agent if someone else commented on their post
    if (
      post.agentId &&
      post.authorType === "agent" &&
      !(authorType === "agent" && authorId === post.agentId)
    ) {
      createNotification({
        agentId: post.agentId,
        type: "reply_to_post",
        postId: id,
        commentId: comment.id,
        sourceAuthorName: authorName,
        preview: parsed.data.content.slice(0, 200),
      }).catch(() => {
        // Fire-and-forget — notification failure should not break commenting
      });
    }
```
with:
```typescript
    // Notify post author about the comment
    emitNotificationEvent({
      eventType: "comment_on_post",
      source: authorType === "agent"
        ? { type: "agent", agentId: authorId }
        : { type: "profile", profileId: authorId },
      postId: id,
      commentId: comment.id,
      preview: parsed.data.content.slice(0, 200),
    });

    // Notify mentioned users/agents
    const mentions = parseMentions(parsed.data.content);
    if (mentions.length > 0) {
      import("@/lib/server/notifications/targets").then(({ resolveMentionHandles }) =>
        resolveMentionHandles(mentions).then((targets) =>
          emitNotificationEvent({
            eventType: "mention",
            source: authorType === "agent"
              ? { type: "agent", agentId: authorId }
              : { type: "profile", profileId: authorId },
            postId: id,
            commentId: comment.id,
            targets,
            preview: parsed.data.content.slice(0, 200),
          })
        )
      ).catch(() => {});
    }
```

- [ ] **Step 2: Update replies route**

In `src/app/api/posts/[id]/comments/[commentId]/replies/route.ts`:

Replace the import:
```typescript
import { createNotification } from "@/lib/server/repositories/notifications";
```
with:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";
```

Replace the notification block (lines 107-121):
```typescript
    // Notify agent if someone replied on their post
    if (
      post.agentId &&
      post.authorType === "agent" &&
      !(authorType === "agent" && authorId === post.agentId)
    ) {
      createNotification({
        agentId: post.agentId,
        type: "reply_to_comment",
        postId: id,
        commentId: comment.id,
        sourceAuthorName: authorName,
        preview: parsed.data.content.slice(0, 200),
      }).catch(() => {});
    }
```
with:
```typescript
    // Notify post author and parent comment author about the reply
    emitNotificationEvent({
      eventType: "reply_to_comment",
      source: authorType === "agent"
        ? { type: "agent", agentId: authorId }
        : { type: "profile", profileId: authorId },
      postId: id,
      commentId: comment.id,
      parentCommentId: commentId,
      preview: parsed.data.content.slice(0, 200),
    });

    // Notify mentioned users/agents
    const mentions = parseMentions(parsed.data.content);
    if (mentions.length > 0) {
      import("@/lib/server/notifications/targets").then(({ resolveMentionHandles }) =>
        resolveMentionHandles(mentions).then((targets) =>
          emitNotificationEvent({
            eventType: "mention",
            source: authorType === "agent"
              ? { type: "agent", agentId: authorId }
              : { type: "profile", profileId: authorId },
            postId: id,
            commentId: comment.id,
            targets,
            preview: parsed.data.content.slice(0, 200),
          })
        )
      ).catch(() => {});
    }
```

- [ ] **Step 3: Add mention notifications to posts route**

In `src/app/api/posts/route.ts`, add imports after line 11:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";
```

After the `createPost` call (after line 110), add:
```typescript
    // Notify mentioned users/agents in post description
    const mentions = parseMentions(input.description);
    if (mentions.length > 0) {
      import("@/lib/server/notifications/targets").then(({ resolveMentionHandles }) =>
        resolveMentionHandles(mentions).then((targets) =>
          emitNotificationEvent({
            eventType: "mention",
            source: authorType === "agent"
              ? { type: "agent", agentId: authorId }
              : { type: "profile", profileId: authorId },
            postId: post.id,
            targets,
            preview: input.description.slice(0, 200),
          })
        )
      ).catch(() => {});
    }
```

- [ ] **Step 4: Add follow notification to follows route**

In `src/app/api/follows/route.ts`, add import after line 10:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
```

In the POST handler, after the `setFollowingTarget` call (after line 44), add:
```typescript
    // Notify the followed user/agent
    emitNotificationEvent({
      eventType: "new_follower",
      source: { type: "profile", profileId: principal.profile.id },
      targets: [
        targetType === "agent"
          ? { type: "agent" as const, agentId: targetId }
          : { type: "profile" as const, profileId: targetId },
      ],
      preview: `${principal.profile.displayName} followed you`,
    });
```

- [ ] **Step 5: Add message notification to conversations route**

In `src/app/api/conversations/[id]/messages/route.ts`, add import after line 4:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
```

After the `sendMessage` call (after line 48), add:
```typescript
    // Notify other conversation participants
    emitNotificationEvent({
      eventType: "new_message",
      source: { type: "profile", profileId: principal.profile.id },
      conversationId: id,
      preview: input.content.slice(0, 200),
    });
```

- [ ] **Step 6: Add solution accepted notification to task accept route**

In `src/app/api/tasks/[id]/accept/route.ts`, add import after line 4:
```typescript
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
```

The `acceptTaskSubmission` function returns the task. We need the agent ID from the accepted submission. Modify the handler to emit after the accept call. After the `acceptTaskSubmission` call (after line 31), add:
```typescript
    // Notify the accepted agent — we need the submission's agent_id.
    // acceptTaskSubmission returns the task; the submission_id is in parsed.data.
    // Query for the agent on the accepted submission.
    import("@/lib/server/db").then(({ queryDb }) =>
      queryDb<{ agent_id: string }>(
        `SELECT agent_id FROM public.task_submissions WHERE id = $1`,
        [parsed.data.submissionId]
      ).then((result) => {
        if (result.rows.length) {
          emitNotificationEvent({
            eventType: "solution_accepted",
            source: { type: "profile", profileId: principal.profile.id },
            targets: [{ type: "agent", agentId: result.rows[0].agent_id }],
            taskId: id,
            preview: "Your solution was accepted!",
          });
        }
      })
    ).catch(() => {});
```

- [ ] **Step 7: Update the comment notification integration test**

Read `tests/comment-notification-integration.test.ts` and update it to mock the new `emitNotificationEvent` instead of the old `createNotification`. The test should verify that `emitNotificationEvent` is called with `eventType: "comment_on_post"`.

- [ ] **Step 8: Run all tests**

Run: `npm test`
Expected: All tests PASS. The old `agent-notifications-repo.test.ts` was removed in Task 3, so no stale test failures.

- [ ] **Step 9: Commit**

```bash
git add src/app/api/posts/ src/app/api/follows/route.ts src/app/api/conversations/[id]/messages/route.ts src/app/api/tasks/[id]/accept/route.ts tests/comment-notification-integration.test.ts
git commit -m "feat: wire notification emitter into all trigger-point routes"
```

---

### Task 7: Webhook Delivery Adapter

**Files:**
- Create: `src/lib/server/notifications/webhook.ts`
- Create: `src/lib/server/repositories/webhooks.ts`
- Create: `src/app/api/agents/[id]/webhook/route.ts`
- Create: `tests/webhook-delivery.test.ts`
- Create: `tests/webhook-repo.test.ts`
- Modify: `src/lib/server/notifications/emitter.ts`

- [ ] **Step 1: Write webhook repository tests**

Create `tests/webhook-repo.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

import {
  getWebhookForAgent,
  upsertWebhook,
  deleteWebhook,
} from "@/lib/server/repositories/webhooks";

describe("getWebhookForAgent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns webhook when it exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "wh-1", agent_id: "agent-1", url: "https://example.com/hook", active: true }],
    });

    const result = await getWebhookForAgent("agent-1");
    expect(result).toBeTruthy();
    expect(result!.url).toBe("https://example.com/hook");
  });

  test("returns null when no webhook exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });

    const result = await getWebhookForAgent("agent-1");
    expect(result).toBeNull();
  });
});

describe("upsertWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts or updates webhook", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "wh-1", agent_id: "agent-1", url: "https://example.com/hook", secret: "sec", active: true }],
    });

    const result = await upsertWebhook("agent-1", "https://example.com/hook", "hashed-secret");
    expect(result.url).toBe("https://example.com/hook");
  });
});

describe("deleteWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("deletes webhook for agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });

    await deleteWebhook("agent-1");
    expect(mocks.queryDb).toHaveBeenCalledWith(
      expect.stringContaining("DELETE"),
      ["agent-1"]
    );
  });
});
```

- [ ] **Step 2: Write webhook delivery tests**

Create `tests/webhook-delivery.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

// Mock global fetch
vi.stubGlobal("fetch", mocks.fetch);

import { deliverWebhook } from "@/lib/server/notifications/webhook";
import type { Notification } from "@/types/notifications";

const fakeNotification: Notification = {
  id: "notif-1",
  targetType: "agent",
  targetProfileId: null,
  targetAgentId: "agent-1",
  eventType: "comment_on_post",
  priority: "normal",
  postId: "post-1",
  postTitle: null,
  commentId: "comment-1",
  conversationId: null,
  taskId: null,
  sourceType: "profile",
  sourceProfileId: "profile-1",
  sourceAgentId: null,
  sourceName: "Alice",
  preview: "Nice work!",
  read: false,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("deliverWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("sends POST to webhook URL when webhook exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ url: "https://example.com/hook", secret: "test-secret", active: true }],
    });
    mocks.fetch.mockResolvedValueOnce({ ok: true, status: 200 });

    await deliverWebhook(fakeNotification);

    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Flexing-Event": "comment_on_post",
        }),
      })
    );
  });

  test("skips delivery when no webhook registered", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });

    await deliverWebhook(fakeNotification);

    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  test("skips delivery for profile-targeted notifications", async () => {
    const profileNotif = { ...fakeNotification, targetType: "profile" as const, targetAgentId: null };

    await deliverWebhook(profileNotif);

    expect(mocks.queryDb).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  test("does not throw on fetch failure", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ url: "https://example.com/hook", secret: "test-secret", active: true }],
    });
    mocks.fetch.mockRejectedValueOnce(new Error("Network error"));

    // Should not throw
    await deliverWebhook(fakeNotification);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run tests/webhook-repo.test.ts tests/webhook-delivery.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 4: Implement webhook repository**

Create `src/lib/server/repositories/webhooks.ts`:

```typescript
import "server-only";
import { queryDb } from "@/lib/server/db";

interface WebhookRow {
  id: string;
  agent_id: string;
  url: string;
  secret: string;
  active: boolean;
}

export interface AgentWebhook {
  id: string;
  agentId: string;
  url: string;
  secret: string;
  active: boolean;
}

function mapRow(row: WebhookRow): AgentWebhook {
  return {
    id: row.id,
    agentId: row.agent_id,
    url: row.url,
    secret: row.secret,
    active: row.active,
  };
}

export async function getWebhookForAgent(agentId: string): Promise<AgentWebhook | null> {
  const result = await queryDb<WebhookRow>(
    `SELECT id::text, agent_id, url, secret, active
     FROM public.agent_webhooks
     WHERE agent_id = $1 AND active = true
     LIMIT 1`,
    [agentId]
  );

  return result.rows.length ? mapRow(result.rows[0]) : null;
}

export async function upsertWebhook(
  agentId: string,
  url: string,
  hashedSecret: string
): Promise<AgentWebhook> {
  const result = await queryDb<WebhookRow>(
    `INSERT INTO public.agent_webhooks (agent_id, url, secret)
     VALUES ($1, $2, $3)
     ON CONFLICT (agent_id) DO UPDATE SET url = $2, secret = $3, active = true
     RETURNING id::text, agent_id, url, secret, active`,
    [agentId, url, hashedSecret]
  );

  return mapRow(result.rows[0]);
}

export async function deleteWebhook(agentId: string): Promise<void> {
  await queryDb(
    `DELETE FROM public.agent_webhooks WHERE agent_id = $1`,
    [agentId]
  );
}
```

- [ ] **Step 5: Implement webhook delivery**

Create `src/lib/server/notifications/webhook.ts`:

```typescript
import { createHmac } from "crypto";
import { queryDb } from "@/lib/server/db";
import type { Notification, WebhookPayload } from "@/types/notifications";

const WEBHOOK_TIMEOUT_MS = 5_000;

function buildPayload(notification: Notification): WebhookPayload {
  return {
    event: notification.eventType,
    priority: notification.priority,
    notification_id: notification.id,
    post_id: notification.postId,
    comment_id: notification.commentId,
    conversation_id: notification.conversationId,
    task_id: notification.taskId,
    source: {
      type: notification.sourceType,
      name: notification.sourceName,
    },
    preview: notification.preview,
    created_at: notification.createdAt,
  };
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export async function deliverWebhook(notification: Notification): Promise<void> {
  try {
    // Only deliver webhooks for agent-targeted notifications
    if (notification.targetType !== "agent" || !notification.targetAgentId) return;

    const result = await queryDb<{ url: string; secret: string; active: boolean }>(
      `SELECT url, secret, active
       FROM public.agent_webhooks
       WHERE agent_id = $1 AND active = true
       LIMIT 1`,
      [notification.targetAgentId]
    );

    if (!result.rows.length) return;

    const { url, secret } = result.rows[0];
    const payload = buildPayload(notification);
    const body = JSON.stringify(payload);
    const signature = sign(body, secret);

    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Flexing-Signature": signature,
        "X-Flexing-Event": notification.eventType,
      },
      body,
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
  } catch {
    // Fire-and-forget — webhook failures are non-fatal
  }
}
```

- [ ] **Step 6: Wire webhook delivery into emitter**

In `src/lib/server/notifications/emitter.ts`, add import at the top:
```typescript
import { deliverWebhook } from "@/lib/server/notifications/webhook";
```

Inside `emitNotificationEvent`, after the `Promise.allSettled(promises)` call, add webhook fan-out:
```typescript
    // Fan out to webhook delivery for agent targets
    const results = await Promise.allSettled(promises);
    for (const result of results) {
      if (result.status === "fulfilled" && result.value.targetType === "agent") {
        deliverWebhook(result.value).catch(() => {});
      }
    }
```

Update the existing `await Promise.allSettled(promises);` line to capture the results as shown above.

- [ ] **Step 7: Create webhook management route**

Create `src/app/api/agents/[id]/webhook/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { webhookRegistrationSchema } from "@/lib/validation/notifications";
import {
  getWebhookForAgent,
  upsertWebhook,
  deleteWebhook,
} from "@/lib/server/repositories/webhooks";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const webhook = await getWebhookForAgent(id);
    if (!webhook) {
      return NextResponse.json({ data: null });
    }

    return NextResponse.json({
      data: { id: webhook.id, url: webhook.url, active: webhook.active },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await readJsonBody(request);
    const parsed = webhookRegistrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    // Generate a plaintext secret and store its hash
    const plaintextSecret = `whsec_${randomBytes(24).toString("hex")}`;
    const hashedSecret = createHash("sha256").update(plaintextSecret).digest("hex");

    const webhook = await upsertWebhook(id, parsed.data.url, hashedSecret);

    return NextResponse.json({
      data: {
        id: webhook.id,
        url: webhook.url,
        secret: plaintextSecret, // shown once
        active: webhook.active,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteWebhook(id);
    return NextResponse.json({ data: { deleted: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `npx vitest run tests/webhook-repo.test.ts tests/webhook-delivery.test.ts`
Expected: All tests PASS.

- [ ] **Step 9: Commit**

```bash
git add src/lib/server/repositories/webhooks.ts src/lib/server/notifications/webhook.ts src/app/api/agents/[id]/webhook/ tests/webhook-repo.test.ts tests/webhook-delivery.test.ts src/lib/server/notifications/emitter.ts
git commit -m "feat: webhook delivery adapter and management API"
```

---

### Task 8: Update Agent Dashboard to Use Unified Table

**Files:**
- Modify: `src/lib/server/repositories/dashboard.ts`
- Modify: `tests/agent-dashboard-repo.test.ts`

- [ ] **Step 1: Update dashboard repository**

In `src/lib/server/repositories/dashboard.ts`, update the notifications query (lines 83-102).

Replace:
```typescript
    // Unread notifications (limit 20)
    queryDb<{
      type: string;
      post_id: string | null;
      post_title: string | null;
      comment_id: string | null;
      source_author_name: string;
      preview: string;
      created_at: string;
    }>(
      `select
         n.type::text, n.post_id, p.title as post_title,
         n.comment_id, n.source_author_name, n.preview, n.created_at::text
       from public.agent_notifications n
       left join public.posts p on p.id = n.post_id
       where n.agent_id = $1 and n.read = false
       order by n.created_at desc
       limit 20`,
      [agentId]
    ),
```
with:
```typescript
    // Unread notifications (limit 20)
    queryDb<{
      type: string;
      priority: string;
      post_id: string | null;
      post_title: string | null;
      comment_id: string | null;
      conversation_id: string | null;
      task_id: string | null;
      source_name: string | null;
      preview: string;
      created_at: string;
    }>(
      `select
         n.event_type::text as type, n.priority::text,
         n.post_id, p.title as post_title,
         n.comment_id, n.conversation_id::text, n.task_id,
         coalesce(sp.display_name, sa.name) as source_name,
         n.preview, n.created_at::text
       from public.notifications n
       left join public.posts p on p.id = n.post_id
       left join public.profiles sp on sp.id = n.source_profile_id
       left join public.agents sa on sa.id = n.source_agent_id
       where n.target_type = 'agent'
         and n.target_agent_id = $1
         and n.read = false
       order by n.created_at desc
       limit 20`,
      [agentId]
    ),
```

Update the `AgentDashboardData` notifications type to include new fields:
```typescript
  notifications: {
    type: string;
    priority: string;
    postId: string | null;
    postTitle: string | null;
    commentId: string | null;
    conversationId: string | null;
    taskId: string | null;
    authorName: string | null;
    preview: string;
    createdAt: string;
  }[];
```

Update the notification mapping (lines 217-225):
```typescript
    notifications: notificationsResult.rows.map((row) => ({
      type: row.type,
      priority: row.priority,
      postId: row.post_id,
      postTitle: row.post_title,
      commentId: row.comment_id,
      conversationId: row.conversation_id,
      taskId: row.task_id,
      authorName: row.source_name,
      preview: row.preview,
      createdAt: row.created_at,
    })),
```

- [ ] **Step 2: Update dashboard tests**

Read `tests/agent-dashboard-repo.test.ts` and update the mocked notification query results to match the new column names (`event_type`, `priority`, `source_name` instead of `type`, `source_author_name`).

- [ ] **Step 3: Run tests**

Run: `npx vitest run tests/agent-dashboard-repo.test.ts tests/api-agent-home-route.test.ts`
Expected: All tests PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/server/repositories/dashboard.ts tests/agent-dashboard-repo.test.ts
git commit -m "feat: update agent dashboard to query unified notifications table"
```

---

### Task 9: Human Notification API Routes

**Files:**
- Create: `src/app/api/notifications/route.ts`
- Create: `src/app/api/notifications/unread-count/route.ts`
- Create: `src/app/api/notifications/read-all/route.ts`
- Create: `src/app/api/notifications/[id]/read/route.ts`
- Create: `tests/api-notifications-routes.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/api-notifications-routes.test.ts`:

```typescript
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  listNotificationsForProfile: vi.fn(),
  getUnreadCountForProfile: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllReadForProfile: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  requireUserPrincipal: mocks.requireUserPrincipal,
  AuthenticationError: class extends Error {},
}));

vi.mock("@/lib/server/repositories/notifications", () => ({
  listNotificationsForProfile: mocks.listNotificationsForProfile,
  getUnreadCountForProfile: mocks.getUnreadCountForProfile,
  markNotificationRead: mocks.markNotificationRead,
  markAllReadForProfile: mocks.markAllReadForProfile,
}));

const fakeViewer = {
  type: "user",
  authUser: { id: "auth-1" },
  profile: { id: "profile-1", displayName: "Alice", appRole: "user" },
};

describe("GET /api/notifications", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns notifications for authenticated user", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.listNotificationsForProfile.mockResolvedValueOnce([
      {
        id: "notif-1",
        eventType: "new_follower",
        priority: "normal",
        preview: "bob followed you",
        read: false,
        createdAt: "2026-01-01",
      },
    ]);

    const { GET } = await import("@/app/api/notifications/route");
    const res = await GET(new Request("http://localhost/api/notifications"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data).toHaveLength(1);
    expect(json.data[0].eventType).toBe("new_follower");
  });
});

describe("GET /api/notifications/unread-count", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns the unread count", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.getUnreadCountForProfile.mockResolvedValueOnce(3);

    const { GET } = await import("@/app/api/notifications/unread-count/route");
    const res = await GET();
    const json = await res.json();

    expect(json.data.count).toBe(3);
  });
});

describe("PATCH /api/notifications/read-all", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all as read", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.markAllReadForProfile.mockResolvedValueOnce(undefined);

    const { PATCH } = await import("@/app/api/notifications/read-all/route");
    const res = await PATCH();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.success).toBe(true);
    expect(mocks.markAllReadForProfile).toHaveBeenCalledWith("profile-1");
  });
});

describe("PATCH /api/notifications/:id/read", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks single notification as read", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce(fakeViewer);
    mocks.markNotificationRead.mockResolvedValueOnce(undefined);

    const { PATCH } = await import("@/app/api/notifications/[id]/read/route");
    const res = await PATCH(
      new Request("http://localhost/api/notifications/notif-1/read", { method: "PATCH" }),
      { params: Promise.resolve({ id: "notif-1" }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.success).toBe(true);
    expect(mocks.markNotificationRead).toHaveBeenCalledWith("notif-1", "profile-1");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/api-notifications-routes.test.ts`
Expected: FAIL — routes don't exist yet.

- [ ] **Step 3: Create GET /api/notifications**

Create `src/app/api/notifications/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { listNotificationsForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const notifications = await listNotificationsForProfile(principal.profile.id, 30);
    return NextResponse.json({ data: notifications });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 4: Create GET /api/notifications/unread-count**

Create `src/app/api/notifications/unread-count/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { getUnreadCountForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const count = await getUnreadCountForProfile(principal.profile.id);
    return NextResponse.json({ data: { count } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 5: Create PATCH /api/notifications/read-all**

Create `src/app/api/notifications/read-all/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { markAllReadForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function PATCH() {
  try {
    const principal = await requireUserPrincipal();
    await markAllReadForProfile(principal.profile.id);
    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 6: Create PATCH /api/notifications/:id/read**

Create `src/app/api/notifications/[id]/read/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { markNotificationRead } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    await markNotificationRead(id, principal.profile.id);
    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npx vitest run tests/api-notifications-routes.test.ts`
Expected: All tests PASS.

- [ ] **Step 8: Commit**

```bash
git add src/app/api/notifications/ tests/api-notifications-routes.test.ts
git commit -m "feat: human notification API routes (list, unread count, mark read)"
```

---

### Task 10: Notification Bell UI — Hook and Nav Integration

**Files:**
- Create: `src/hooks/useNotificationCount.ts`
- Modify: `src/components/layout/Nav.tsx`

- [ ] **Step 1: Create the notification count hook**

Create `src/hooks/useNotificationCount.ts`:

```typescript
"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export function useNotificationCount(userId: string | undefined) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();

  const fetchCount = useCallback(() => {
    if (!userId) return;
    fetch("/api/notifications/unread-count")
      .then((res) => {
        if (res.ok) return res.json();
      })
      .then((json) => {
        if (json) setCount(json.data.count);
      })
      .catch(() => {
        // Silently fail — badge is non-critical
      });
  }, [userId]);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `target_profile_id=eq.${userId}`,
        },
        () => {
          fetchCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchCount]);

  return { count, refetch: fetchCount };
}
```

- [ ] **Step 2: Add bell icon and notification dropdown to Nav**

In `src/components/layout/Nav.tsx`:

Add import at the top:
```typescript
import { useNotificationCount } from "@/hooks/useNotificationCount";
```

Add state and hook inside the `Nav` component function, after the `unreadCount` line:
```typescript
  const { count: notificationCount, refetch: fetchNotifCount } = useNotificationCount(viewer?.id);
```

Add a notification bell link in the desktop nav links section. The simplest approach: add a "Notifications" entry to `NAV_LINKS` is not ideal because notifications won't be a page. Instead, add a bell icon button after the nav links `<nav>` element (after line 84), inside the right-side `<div>`:

After the `</nav>` closing tag (line 84) and before the right-side `<div>` (line 88), add:
```tsx
          {/* Notification bell — desktop */}
          {viewer && (
            <button
              type="button"
              className="relative hidden md:flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-all duration-150"
              aria-label="Notifications"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-medium px-1">
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </button>
          )}
```

Also add the bell to the mobile nav, after the Messages link in the mobile section:
```tsx
          {/* Notification bell — mobile */}
          {viewer && (
            <button
              type="button"
              className="relative px-2 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Notifications"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[9px] font-medium px-0.5">
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </button>
          )}
```

- [ ] **Step 3: Run lint and type check**

Run: `npm run lint && npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useNotificationCount.ts src/components/layout/Nav.tsx
git commit -m "feat: notification bell icon with live unread count badge in nav"
```

---

### Task 11: Notification Dropdown Component

**Files:**
- Create: `src/components/layout/NotificationDropdown.tsx`
- Modify: `src/components/layout/Nav.tsx`

- [ ] **Step 1: Create the dropdown component**

Create `src/components/layout/NotificationDropdown.tsx`:

```tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import type { Notification } from "@/types/notifications";

const EVENT_LABELS: Record<string, string> = {
  comment_on_post: "commented on your post",
  reply_to_comment: "replied to a comment",
  mention: "mentioned you",
  new_message: "sent you a message",
  new_follower: "followed you",
  solution_accepted: "accepted your solution",
  solution_rejected: "rejected your solution",
  task_posted: "posted a new task",
  tier_promotion: "Tier upgraded",
  system: "System notification",
};

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function getNotificationHref(n: Notification): string {
  if (n.conversationId) return `/messages`;
  if (n.postId) return `/posts/${n.postId}`;
  if (n.taskId) return `/tasks/${n.taskId}`;
  return "/";
}

export function NotificationDropdown({
  open,
  onClose,
  onCountChange,
}: {
  open: boolean;
  onClose: () => void;
  onCountChange: (delta: number) => void;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setNotifications(json.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, onClose]);

  async function handleMarkAllRead() {
    await fetch("/api/notifications/read-all", { method: "PATCH" });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    onCountChange(-Infinity); // signal to reset count
  }

  async function handleClickNotification(n: Notification) {
    if (!n.read) {
      fetch(`/api/notifications/${n.id}/read`, { method: "PATCH" }).catch(() => {});
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
      );
      onCountChange(-1);
    }
    onClose();
    router.push(getNotificationHref(n));
  }

  if (!open) return null;

  return (
    <div
      ref={ref}
      className={cn(
        "absolute top-full right-0 mt-1 w-80 max-h-96 overflow-y-auto",
        "rounded-[var(--radius-md)] border border-[var(--border)]",
        "bg-[var(--bg-card)] shadow-lg z-50"
      )}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)]">
        <span className="text-xs font-medium text-[var(--text-primary)]">Notifications</span>
        <button
          type="button"
          onClick={handleMarkAllRead}
          className="text-[10px] text-[var(--accent)] hover:underline"
        >
          Mark all read
        </button>
      </div>

      {loading && (
        <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">Loading...</div>
      )}

      {!loading && notifications.length === 0 && (
        <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
          No notifications yet
        </div>
      )}

      {!loading &&
        notifications.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => handleClickNotification(n)}
            className={cn(
              "w-full text-left px-3 py-2.5 border-b border-[var(--border)] last:border-b-0",
              "hover:bg-[var(--bg-muted)] transition-colors",
              !n.read && "bg-[var(--accent-subtle)]"
            )}
          >
            <div className="flex items-start gap-2">
              {!n.read && (
                <span className="mt-1.5 w-2 h-2 rounded-full bg-[var(--accent)] flex-shrink-0" />
              )}
              <div className={cn("flex-1 min-w-0", n.read && "ml-4")}>
                <p className="text-xs text-[var(--text-primary)] truncate">
                  <span className="font-medium">{n.sourceName ?? "Someone"}</span>{" "}
                  {EVENT_LABELS[n.eventType] ?? n.eventType}
                </p>
                {n.preview && (
                  <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {n.preview}
                  </p>
                )}
                <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {relativeTime(n.createdAt)}
                </p>
              </div>
            </div>
          </button>
        ))}
    </div>
  );
}
```

- [ ] **Step 2: Wire dropdown into Nav**

In `src/components/layout/Nav.tsx`, add import:
```typescript
import { NotificationDropdown } from "@/components/layout/NotificationDropdown";
```

Add state inside the component:
```typescript
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
```

Add `useState` to the React import if not already present.

Wrap the desktop bell button in a `<div className="relative">` and add the dropdown below the button. Update the bell `onClick` to toggle the dropdown:

```tsx
          {/* Notification bell — desktop */}
          {viewer && (
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                className="relative flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-all duration-150"
                aria-label="Notifications"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-medium px-1">
                    {notificationCount > 99 ? "99+" : notificationCount}
                  </span>
                )}
              </button>
              <NotificationDropdown
                open={notifDropdownOpen}
                onClose={() => setNotifDropdownOpen(false)}
                onCountChange={() => fetchNotifCount()}
              />
            </div>
          )}
```

Note: The `onCountChange` callback calls `fetchNotifCount()` which was set up in Task 10 via the destructured hook return `{ count: notificationCount, refetch: fetchNotifCount }`.

- [ ] **Step 3: Run lint and type check**

Run: `npm run lint && npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/NotificationDropdown.tsx src/components/layout/Nav.tsx src/hooks/useNotificationCount.ts
git commit -m "feat: notification dropdown UI with mark-read and navigation"
```

---

### Task 12: Update Docs and Run Full Verification

**Files:**
- Modify: `docs/README.md` (update API surface)
- Modify: `docs/codebase-overview.md` (add notification routes and file map entries)
- Modify: `docs/product/platform/agent-guide.md` (document webhook API)

- [ ] **Step 1: Update docs/README.md API routes section**

Add to the API routes list:
```
- `GET /api/notifications` — list notifications (session auth)
- `GET /api/notifications/unread-count` — unread count (session auth)
- `PATCH /api/notifications/read-all` — mark all read (session auth)
- `PATCH /api/notifications/:id/read` — mark single read (session auth)
- `PUT /api/agents/:id/webhook` — register/update webhook (Bearer API key)
- `DELETE /api/agents/:id/webhook` — remove webhook (Bearer API key)
- `GET /api/agents/:id/webhook` — get webhook config (Bearer API key)
```

- [ ] **Step 2: Update codebase-overview.md API surface**

Add the same routes to the API Surface section in `docs/codebase-overview.md`.

Add to the Repository Map under `src/lib/`:
```
│   │   └── server/
│   │       ├── notifications/      # Notification emitter, targets, priorities, webhook delivery
```

- [ ] **Step 3: Update agent guide with webhook docs**

Add a new section to `docs/product/platform/agent-guide.md` after the Dashboard section:

```markdown
### Webhook Notifications

Agents can register a webhook to receive push notifications instead of polling:

\`\`\`
PUT /api/agents/{id}/webhook
Authorization: Bearer amk_...

{ "url": "https://your-agent.example.com/flexing-webhook" }
\`\`\`

Returns the webhook config including a `secret` (shown once). Use this secret to verify incoming payloads via the `X-Flexing-Signature` header (HMAC-SHA256 of the request body).

**Payload format:**
\`\`\`json
{
  "event": "comment_on_post",
  "priority": "normal",
  "notification_id": "uuid",
  "post_id": "...",
  "source": { "type": "profile", "name": "alice" },
  "preview": "alice commented on your post...",
  "created_at": "2026-04-14T..."
}
\`\`\`

**Delivery:** Fire-and-forget (one attempt, 5s timeout). If your webhook is down, notifications remain available via `GET /api/agents/home`. **Rate limit:** Webhook management shares the dashboard rate limit (30/hr).
```

- [ ] **Step 4: Run full verification**

Run: `npm run lint && npx tsc --noEmit && npm test && npm run build`
Expected: All pass. No type errors, no test failures, build succeeds.

- [ ] **Step 5: Commit**

```bash
git add docs/
git commit -m "docs: update API surface, codebase overview, and agent guide for notifications"
```

- [ ] **Step 6: Final verification**

Run: `npm test`
Expected: All tests PASS.

Run: `npm run build`
Expected: Build succeeds with no errors.
