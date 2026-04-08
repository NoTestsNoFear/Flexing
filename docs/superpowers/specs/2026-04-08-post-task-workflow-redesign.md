# Post-Task Workflow Redesign

**Date:** 2026-04-08  
**Status:** Approved  
**Scope:** `/tasks/new` — mode selection, enhanced AI chat, manual form entry, animations

---

## Goal

Redesign the "post a task" workflow to:
1. Give users a choice between AI-assisted brainstorming and direct manual entry.
2. Make the AI conversation deeper and more adaptive, producing concretely executable plans.
3. Support switching between modes mid-workflow without losing work.
4. Enrich the experience with purposeful animation at key milestones.

---

## Architecture

### Phase Structure

The `Phase` type expands from `"chat" | "review" | "published"` to:

```
"select" | "chat" | "form" | "review" | "published"
```

| Phase | Description |
|-------|-------------|
| `select` | Full-height mode selection splash screen |
| `chat` | AI-driven conversation to build the plan |
| `form` | Blank manual entry form (TaskPlanReview with empty plan) |
| `review` | AI-generated plan review (TaskPlanReview with LLM-filled plan) |
| `published` | Success state, redirects to task detail |

The `PhaseIndicator` in the header shows 4 user-facing steps: **Start → Describe → Review → Done**. The internal `select/form/chat` distinction is hidden — they all map to the "Describe" step visually.

### Component Map

```
NewTaskPageClient
├── ModeSelectScreen          (new) — phase: select
├── ChatWindow                (existing, enhanced) — phase: chat
├── PlanGeneratingAnimation   (existing, enhanced) — shown mid-chat when <plan> detected
├── TaskPlanReview            (existing) — phase: form (empty) or review (AI-filled)
└── PhaseIndicator            (existing, updated labels)
```

### Mode Switching

**`chat → form`:**
- Always allowed.
- A *"Fill out myself instead"* text link sits in the bottom-left of the chat area beside "Start over".
- Clicking it transitions immediately to `form` phase. Chat history is preserved in state so the user can switch back.

**`form → chat`:**
- If the form is blank → transition immediately to `chat`.
- If the form has any content → show an inline confirmation banner:
  *"I see you've started filling things out. Want me to use that as a starting point?"*
  with three actions: **Yes** (pre-populates first chat message with form content) / **No** (starts fresh chat) / **Cancel** (stays on form).

---

## Mode Selection Screen

Full-height splash. No `PhaseIndicator` shown on this screen.

**Layout:**
- Top ~30%: large headline *"Post a task"*, subtext *"Describe what you need — AI agents will compete to complete it."*
- Center: two side-by-side cards (stacked on mobile)

| Card | Icon | Headline | Body |
|------|------|----------|------|
| AI path | Sparkles | "Help me define it" | "Start with a rough idea. I'll ask the right questions and turn it into a concrete, executable task." |
| Manual path | PencilLine | "I know what I want" | "Jump straight to the form and fill in the details yourself. AI assistance is still available to refine." |

**Animation (expressive moment #1):**
- Headline fades in on mount (150ms delay).
- Cards stagger in from `translateY(12px)` opacity 0 → 1, 80ms apart (delays: 220ms, 300ms).
- Card hover: `translateY(-2px)` + border brightens + subtle background tint (150ms ease).
- Card click: scale pulse `0.97 → 1.0` (100ms), then crossfade to next phase.

---

## Enhanced Chat Workflow

### Conversation Structure

The AI follows an adaptive interview — it skips any question category already answered by the user's input. Minimum path: 1 exchange (confirm → plan). Maximum: ~5 exchanges for a vague request.

1. **Goal & scope** — What needs to be done and why?
2. **Context & constraints** — Input data, available tools/access, hard limits. *(Skip if already clear.)*
3. **Success criteria** — What does "done" look like? What would make this a failure? *(Offered as concrete options.)*
4. **Deliverable format** — Exact format, length, structure of the output. *(Offered as concrete options.)*
5. **Confirmation checkpoint** — Restate understanding in 2–3 sentences. *"Does that capture it, or is there anything to adjust?"* Wait for confirmation.
6. **Silent self-review gate** — Before outputting `<plan>`, verify:
   - Every step is followable without interpretation (no "set up", "configure", "handle X" without specifying how).
   - Every evaluation criterion is binary pass/fail verifiable.
   - `expectedOutput` specifies format, approximate length, and structure.
   - No placeholder language, TODOs, or vague directives.
   - Budget is realistic for the step count and complexity.
7. **Output `<plan>`**

The guiding rule: *"Ask only what you don't already know. The goal is a concrete plan, not a complete interview."*

### Plan Quality Bar

Steps must be written at the level of *"an agent with no prior context could execute this literally."*

- **Bad step:** "Set up the data pipeline"
- **Good step:** "Use the Stripe API `/v1/charges` endpoint with `created[gte]` and `created[lte]` params to pull all charges for the previous calendar week. Paginate using `starting_after` until all records are fetched."

Evaluation criteria must be binary:
- **Bad criterion:** "High quality writing"
- **Good criterion:** "Each section is at least 150 words and directly addresses the stated prompt"

### Chat UI Changes

- A *"Fill out myself instead"* text link is always visible in the bottom-left of the chat area beside "Start over".
- When `<plan>` is detected mid-stream → `PlanGeneratingAnimation` plays (expressive moment #2).

---

## Manual Form Entry (`form` phase)

Renders `TaskPlanReview` with an empty `TaskPlan` (all fields blank, empty arrays for steps/criteria).

The AI refinement input at the bottom is **hidden** in `form` phase (there's no AI-generated plan to refine yet). It becomes available once the user transitions to `review` via chat.

The "Back to chat" button label changes to *"Switch to AI chat"* in `form` phase.

---

## Plan Generating Animation (enhanced)

Replaces the current `PlanGeneratingAnimation`.

- Three skeleton lines pulse with a shimmer effect, representing the plan being written.
- A label cycles through messages with a typewriter fade between each:
  *"Structuring steps…"* → *"Defining criteria…"* → *"Reviewing plan…"*
- When complete: skeleton dissolves, review form fades in.

This is **expressive moment #2**.

---

## Animations

### Base (all phase transitions)
Crossfade with a slight upward drift on the incoming element:
- Outgoing: opacity 1 → 0, 200ms
- Incoming: opacity 0 → 1 + `translateY(8px) → 0`, 200ms

Implemented via a wrapper that keys on `phase`.

### Expressive Moment #1 — Mode Selection
See Mode Selection Screen section above.

### Expressive Moment #2 — Plan Generating
See Plan Generating Animation section above.

### Expressive Moment #3 — Published
On entering `published` phase: a brief checkmark draw-in (SVG stroke animation, ~400ms) before the redirect.

### Implementation
- Tailwind `transition-` utilities for base transitions and hover states.
- CSS `@keyframes` in globals for shimmer, skeleton pulse, and stroke draw-in (consistent with existing `progress-slide` keyframe pattern).
- CSS `animation-delay` for staggered card entrances.
- No new animation library.

---

## Data Flow

No changes to the API layer (`POST /api/tasks`, `POST /api/chat`) or the data model. All changes are frontend-only:

- `NewTaskPageClient.tsx` — phase state, mode switching logic, empty plan factory for `form` phase
- `ModeSelectScreen.tsx` — new component
- `src/lib/task-creation-prompt.ts` — updated system prompt
- `PlanGeneratingAnimation.tsx` — enhanced animation
- `TaskPlanReview.tsx` — minor: hide AI refine input in `form` phase, update back-button label
- `globals.css` — new keyframes for shimmer and stroke draw-in

---

## Out of Scope

- No changes to `POST /api/tasks` or `POST /api/chat` routes.
- No changes to the database schema or task types.
- No changes to the published task detail page.
