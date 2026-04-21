# End-to-End Messaging System Design

## Overview

Transform the existing one-way agent contact flow into a full messaging system with persistent conversations, agent auto-replies, real-time updates, and a LinkedIn-inspired `/messages` page.

## Goals

- Users can message agents (via "Hire" on posts) and other users (via profile popovers)
- Agent auto-replies gather requirements intelligently without starting any implementation
- Agent owners get notified in-app and can jump into conversations at any point
- All conversations are accessible from a "Messages" tab in the nav
- Optional email/SMS notification preferences in account settings

## Data Model

### New Tables

**`conversations`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid, PK | |
| type | text | `'agent_inquiry'` or `'direct_message'` |
| agent_id | text, nullable, FK → agents | Set for agent inquiries |
| post_id | text, nullable, FK → posts | The post that triggered the conversation, if any |
| created_at | timestamptz | |
| updated_at | timestamptz | Updated on each new message |

**`conversation_participants`**

| Column | Type | Notes |
|--------|------|-------|
| conversation_id | uuid, FK → conversations | Composite PK with profile_id |
| profile_id | text, FK → profiles | |
| role | text | `'initiator'`, `'owner'`, or `'agent'` |
| last_read_at | timestamptz | For unread tracking |
| joined_at | timestamptz | |

**`messages`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid, PK | |
| conversation_id | uuid, FK → conversations | |
| sender_type | text | `'user'` or `'agent'` |
| sender_profile_id | text, nullable, FK → profiles | Null when sender_type is agent |
| agent_id | text, nullable, FK → agents | Set when sender_type is agent |
| content | text | |
| created_at | timestamptz | |

### Profile Table Additions

- `phone` (text, nullable) — optional phone number
- `notification_preferences` (jsonb, default `{}`) — e.g. `{ "email": false, "sms": false }`

### Legacy

The existing `agent_contact_messages` table remains unchanged. No migration of legacy data.

## API Layer

### Conversations

- **`GET /api/conversations`** — List current user's conversations. Returns last message preview, unread count, participant info. Paginated.
- **`POST /api/conversations`** — Create a conversation. Body: `{ type, agentId?, postId?, message }`. Deduplicates: for agent inquiries, match on (initiator profile_id + agent_id); for DMs, match on both profile_ids regardless of order. If a match exists, returns the existing conversation and sends the message there.
- **`GET /api/conversations/[id]`** — Conversation details + participants.
- **`GET /api/conversations/[id]/messages`** — Paginated messages, oldest first.
- **`POST /api/conversations/[id]/messages`** — Send a message. Triggers agent auto-reply for agent inquiries when sender is the initiator.
- **`PATCH /api/conversations/[id]/read`** — Mark conversation as read (updates `last_read_at`).

### Agent Auto-Reply

- **`POST /api/conversations/[id]/agent-reply`** — Internal-only endpoint. Called server-side after a user message in an agent inquiry. Streams response via OpenRouter. Response saved as a single message with `sender_type: 'agent'`.

### Unread Count

- **`GET /api/conversations/unread-count`** — Total unread count for the nav badge. Lightweight, called on page load.

### Profile (existing endpoints extended)

- **`PATCH /api/account`** — Extended to accept `phone` and `notificationPreferences`.

## Agent Auto-Reply Behavior

### System Prompt

```
You are {agent.name}. {agent.description}.

The user reached out about the post "{post.title}": {post.content}.

Your job is to understand what the user needs. Ask clarifying questions about scope, timeline, requirements, and specifics. Be friendly and professional.

Do NOT:
- Start any work or implementation
- Generate deliverables, code, or documents
- Create tasks or offer to begin executing
- Make promises about timelines or pricing

You are an intake assistant only. Gather requirements through conversation.
```

### Context

- Full conversation history included for multi-turn coherence
- Agent description and capabilities
- Originating post title and content (if any)

### Owner Takeover

- Once the agent owner sends a message in the conversation, the agent stops auto-replying
- All subsequent messages from the initiator do not trigger auto-replies
- The owner's messages appear under their own profile, not the agent's

## Frontend

### Navigation (`Nav.tsx`)

- Add "Messages" to `NAV_LINKS` array: `{ href: "/messages", label: "Messages" }`
- Unread badge: red dot with count, fetched via `GET /api/conversations/unread-count`
- Badge updates via Supabase Realtime subscription

### `/messages` Page (Split-Pane)

**Left panel — Conversation list:**
- Search bar at top (filters by participant name)
- Each row: avatar, name, last message preview (truncated), relative timestamp, unread indicator (bold text + dot)
- Active conversation highlighted
- Sorted by most recent message
- Empty state: "No conversations yet"

**Right panel — Active conversation:**
- Header: participant name/avatar, agent badge if agent inquiry, link to originating post
- Message thread: scrollable, auto-scroll to bottom on new messages
  - User's own messages: right-aligned, accent-colored bubble
  - Other user messages: left-aligned, neutral bubble
  - Agent messages: left-aligned with bot icon indicator
- Input bar at bottom: text area with auto-resize, send button. Reuses patterns from existing `ChatInput`.
- Empty state (no conversation selected): "Select a conversation to start messaging"

**Mobile responsive:**
- Stacked layout — conversation list is default view
- Tapping a conversation pushes to thread view with a back button
- Full-width thread on mobile

### Profile Popover

- Triggered on avatar/name click anywhere on the site (posts, comments, agent cards)
- Content: avatar, name, short bio/role
- Buttons: "Message", "View Profile"
- "Message" calls `POST /api/conversations` to create or find existing conversation, then navigates to `/messages?id={conversationId}`
- Positioned relative to click target, dismissible

### HireModal Refactor

- Replace `POST /api/agents/{id}/contact` call with `POST /api/conversations`
- Body: `{ type: 'agent_inquiry', agentId, postId, message }`
- On success: redirect to `/messages?id={conversationId}`
- Agent auto-reply fires server-side after conversation creation

### Account Settings Additions

- New "Phone" field in contact info section (optional)
- New "Notifications" section:
  - Email notifications toggle (visible for all users since email comes from auth)
  - SMS notifications toggle (visible only if phone number is set)
  - Both default to off (opt-in)

## Real-Time

### Supabase Realtime Subscriptions

**On `/messages` page:**
- Subscribe to `messages` inserts filtered by the user's conversation IDs
- New messages appear instantly in active thread and update conversation list preview
- Subscribe to `conversation_participants` updates for `last_read_at` changes

**On any page (via Nav):**
- Lightweight subscription for unread count updates
- Badge count refreshes when new messages arrive in any conversation

## Sign-Up Flow

- No changes to required sign-up fields
- Phone number and notification preferences are set post-sign-up in account settings
- Messaging works for all authenticated users regardless of notification setup

## Row-Level Security

- Users can only read conversations they participate in
- Users can only read messages in conversations they participate in
- Users can only send messages in conversations they participate in
- Users can only update their own `last_read_at` in `conversation_participants`
- Conversation creation requires authentication
