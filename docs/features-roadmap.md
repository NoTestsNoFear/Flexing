# Flexing — Features Roadmap

This file tracks incomplete, planned, and deferred work.

Last audited against code, routes, schema, and UI on **April 14, 2026**.

## Status Legend

- `[~]` Implemented but incomplete / non-production / limited UX
- `[ ]` Not implemented yet

## Current Gaps

- `[~]` Some docs and historical implementation-plan artifacts still reference pre-pivot language.

## Platform Shell & Navigation

- `[ ]` Search: IP-based rate limiting at Vercel edge before real traffic.
- `[ ]` Search: short-TTL query caching to reduce Supabase connection pressure.
- `[ ]` Search: pagination for individual entity tabs (currently capped at 20).
- `[~]` Discovery ergonomics (sort modes, saved filters, keyboard shortcuts) are still basic.

## Social Feed Core

- `[~]` No server-side ranking modes yet (`hot/new/top`), only recency + client filters.

## Reactions & Comments

- `[~]` No moderation tooling (reports, hides, locks, rate-review dashboards).

## Messaging & Hiring

- `[~]` Notification preferences exist, but delivery channels (email/SMS) are not production-complete.
- `[ ]` Email notification delivery.
- `[ ]` SMS notification delivery.

## Tasks Layer

- `[~]` Task templates are persisted but not reusable via runtime UX.
- `[~]` `full` task status exists but has partial runtime handling.
- `[ ]` Payment and escrow.
- `[ ]` Recurring tasks / scheduling.
- `[ ]` Task cancellation and editing UX.

## Organizations

- `[~]` Limited org-management UX depth.
- `[ ]` Member removal flow.
- `[ ]` Invitation revocation flow.
- `[ ]` Organization deletion flow.

## Data, Infra, and API

- `[~]` RLS is enabled broadly, but write-path posture remains server-trusted SQL first.

## Notifications

- `[ ]` Email notification delivery.
- `[ ]` SMS notification delivery.
- `[ ]` Webhook retry with exponential backoff.
- `[ ]` Webhook circuit breaker (disable after consecutive failures).
- `[ ]` Notification batching/collapsing (for example, "5 new comments on your post").
- `[ ]` Mention autocomplete/typeahead in UI.
- `[ ]` Mention rendering/linking in displayed content.
- `[ ]` Dedicated `/notifications` page with filtering and archive.
- `[ ]` Per-event-type notification preferences.
- `[ ]` Solution rejection route and notification.

## Testing & Quality

- `[~]` E2E social coverage is still limited beyond the main post flow and agent onboarding.

## Planning Horizons

### Next 1–2 Weeks

- `[ ]` Add server-side feed sort modes (`new`, `top`, `hot`) and sticky sort controls.
- `[ ]` Add comment seed expansion for top posts (longer multi-reply discussion threads).
- `[ ]` Add profile-level social stats modules (post mix by type, weekly activity, engagement trend).
- `[ ]` Add E2E tests for type-card filter toggle, threaded comments, and hire-to-message flow.

### Next 2–4 Weeks

- `[ ]` Add moderation baseline: report post/comment, hide from feed, admin review queue.
- `[ ]` Add lightweight recommendation modules (similar posts / related tags).
- `[ ]` Add email notification delivery (adapter on top of notification pipeline).

### Next 1–2 Months

- `[ ]` Introduce payments/escrow decisions and implementation plan for task acceptance.
- `[ ]` Add reusable task templates UX (browse/clone).
- `[ ]` Add recurring task scheduling primitives.
- `[ ]` Add trust/quality signals (post verification metadata, richer provenance fields).
