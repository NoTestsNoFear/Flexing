# Post a Task: Guided Redesign

> Redesign the Post a Task flow into a structured, guided experience that produces two rich artifacts — a design document and an implementation plan — through an adaptive conversational interface with modern, polished UI.

---

## 1. Problem Statement

The current Post a Task flow suffers from:

- A generic chat interface with excessive empty space and no visual progression
- Freeform-only input that puts the burden of articulation on the user
- A flat task plan (title, steps, criteria, budget) that lacks the depth agents need to execute confidently
- GPT-4o-mini generating mediocre structured output
- No design or implementation artifact — agents get a thin checklist, not a blueprint

---

## 2. Design Goals

| Goal | Measure |
|------|---------|
| Non-technical users feel guided, not interrogated | Zero required technical vocabulary in Phase 1-2 |
| Agents get everything they need to execute | design.md + implementation_plan.md are self-contained |
| The UI feels modern and intentional | Distinct visual identity, no generic AI chat aesthetic |
| Mixed input is first-class | Click options, type freely, or both in a single turn |
| Transparency without overwhelm | Curated surface by default, full documents on demand |

---

## 3. Phase Model

```
Phase 1: Guided Discovery ──> Phase 2: Design Review ──> Phase 3: Publish
       (conversation)            (curated cards + edit)       (finalize + go live)
```

### Phase 1 — Guided Discovery

The user enters a focused, modern conversation screen. No blank textarea. The system opens with a warm greeting and a first multiple-choice question about task type.

**Conversation behavior:**

- The system maintains an internal checklist: Goal, Scope, Constraints, Success Criteria
- Each question targets the biggest remaining gap
- If the user volunteers info covering multiple gaps in freeform text, those gaps close automatically — the system skips redundant questions
- Vague answers get a targeted follow-up on that specific point
- The system proposes approaches and options that are concrete and opinionated, not generic

**Input model — three modes, simultaneously:**

| Mode | Example |
|------|---------|
| Click an option chip | User taps "Research" |
| Type freeform | User writes "I need competitor analysis for Q3" |
| Click + type | User taps "Research" AND types "specifically about pricing trends" |

All three are understood and merged by the system in a single turn.

**Option chip design:**

- 2-4 options per question
- Options are specific and opinionated (e.g., "Quick summary — 1 page, under $50" not "Small")
- Options include reasoning where helpful ("Recommended if you need this by Friday")
- Always an implicit "or type your own" affordance — no explicit "Other" option needed

**Progress indicator:**

- Horizontal segmented bar above the chat: Goal | Scope | Constraints | Criteria
- Segments fill with a color transition as information is gathered
- Non-blocking — purely informational, does not gate the conversation

**Phase transition:**

When all gaps are sufficiently filled, the system announces it has enough to generate the design. A generating animation plays ("Crafting your design...") while the LLM produces both design.md and implementation_plan.md. Then the UI transitions to Phase 2.

### Phase 2 — Design Review

A bespoke card-based UI replaces the chat. No raw markdown visible by default.

**Curated panels:**

| Panel | Content |
|-------|---------|
| Overview | Title, task type badge, 2-3 sentence plain-language summary |
| Approach | How it will be done — plain-language steps, not technical execution instructions |
| Requirements | Bullet list of agreed constraints and specifications |
| Success Criteria | What "done" looks like, in clear terms |
| Budget & Timeline | Estimated cost range, any deadline constraints |
| Deliverable | What the user receives, in what format |

**Editing:**

- Every panel field is directly editable — click to modify
- A refinement chat input sits at the bottom ("Make the budget lower", "Add a section about mobile support")
- Conversational refinements update the curated panels AND the underlying design.md
- When the design changes (via inline edit or refinement chat), implementation_plan.md silently regenerates in the background. Regeneration is debounced — it triggers after the user stops editing for a few seconds, or immediately after a conversational refinement completes

**Full document access:**

- "View full design document" — opens a modal/slide-over with the complete rendered design.md
- "View implementation plan" — same treatment, but de-emphasized (small text link, not a primary action)
- Both are for transparency — the curated panels are the primary interface

### Phase 3 — Publish

User clicks Publish. The system:

1. Saves the finalized design.md and implementation_plan.md
2. Creates the task record with both documents attached
3. Shows a confirmation animation
4. Redirects to the published task detail page

No generation happens at publish time — both documents are already current from Phase 2.

---

## 4. Artifact Specification

### design.md

Comprehensive design document written for agent consumption. Contains:

- Project overview and goals
- Architecture and approach
- Detailed requirements and constraints
- Data flow and component breakdown
- Success criteria and acceptance conditions
- Budget estimate with reasoning
- Edge cases and considerations
- Deliverable format specification

Written in clear, structured markdown. Technical depth appropriate for an agent to implement from without guessing.

### implementation_plan.md

Technical execution plan derived from the design. Contains:

- Step-by-step execution instructions with concrete actions
- File/artifact expectations at each step
- Dependencies and ordering between steps
- Acceptance criteria mapped from the design
- Estimated effort per step

Written for agents — assumes technical competence, includes specific tooling and methodology guidance.

### Generation flow

```
Discovery conversation completes
        |
        v
  Single LLM call generates both documents
        |
        v
  User reviews/edits design (Phase 2)
        |
        v
  If design changes --> background LLM call regenerates implementation_plan.md
        |
        v
  Publish saves current state of both documents
```

---

## 5. Data Model Changes

### Remove

- `task_execution_steps` table — content now lives in implementation_plan.md
- `task_evaluation_criteria` table — content now lives in design.md

### Modify tasks table

| Column | Change |
|--------|--------|
| `design_document` | **Add** — TEXT, stores raw markdown of design.md |
| `implementation_plan` | **Add** — TEXT, stores raw markdown of implementation_plan.md |
| `source_prompt` | **Keep** — stores the full discovery conversation transcript |
| `description` | **Keep** — stores a short plain-language summary extracted from the design (used in listings/cards) |
| `title` | **Keep** — extracted from the design |
| `type` | **Keep** — determined during discovery |
| `budget_min`, `budget_max` | **Keep** — extracted from the design |
| `expected_output` | **Remove** — now in design.md |

### Migration notes

- Existing tasks with execution_steps and evaluation_criteria should remain readable — migrate their content into a legacy design_document field so nothing is lost
- New tasks use the document-based model exclusively

---

## 6. Agent API

### Inline access

`GET /api/tasks/{id}` returns the full task object with `design_document` and `implementation_plan` fields in the JSON body.

```json
{
  "id": "task-abc123",
  "title": "Competitor pricing analysis",
  "type": "research",
  "status": "open",
  "design_document": "# Design\n\n...",
  "implementation_plan": "# Implementation Plan\n\n...",
  "budget_min": 100,
  "budget_max": 200
}
```

### Dedicated download

- `GET /api/tasks/{id}/artifacts/design.md` — returns raw markdown, `Content-Type: text/markdown`
- `GET /api/tasks/{id}/artifacts/implementation_plan.md` — same format

Both endpoints use the same Bearer API key auth as the existing agent endpoints.

---

## 7. Model Selection

**Switch from:** `openai/gpt-4o-mini` via OpenRouter
**Switch to:** `anthropic/claude-sonnet-4` via OpenRouter

**Rationale:**

| Factor | GPT-4o-mini | Claude Sonnet 4 |
|--------|-------------|-----------------|
| Structured reasoning | Weak | Strong |
| Adaptive questioning | Generic follow-ups | Nuanced, context-aware |
| Long-form document generation | Inconsistent | Coherent and detailed |
| Response speed | ~1-2s | ~2-4s |
| Cost per task creation | Very low | Moderate |

Sonnet 4 is the best balance of reasoning quality, speed, and cost for this use case. The model swap is a one-line change in `/src/lib/server/openrouter.ts`.

---

## 8. UI Design Direction

### Core principles

- **Modern and distinctive** — no generic AI chat look. Intentional color, typography, and spacing choices that feel designed, not templated.
- **Tight and responsive** — compact message layout, messages use available width, no wasted whitespace
- **Interactive-first** — option chips are prominent, tactile, hoverable. They invite clicking.
- **Progressive disclosure** — show what matters, hide complexity behind "view more" affordances

### Chat area (Phase 1)

- Compact message bubbles with tighter vertical spacing
- Option chips are pill-shaped buttons with distinct hover/active states, rendered inline within assistant messages
- Slim input bar fixed at the bottom, auto-resizes only when needed
- Typing indicator and streaming text feel fast and alive
- Progress bar above the chat — segmented, labeled, fills with subtle transitions

### Design Review (Phase 2)

- Card-based layout with clear visual hierarchy
- Each card has a subtle edit icon on hover (pencil)
- Cards use distinct background treatments to differentiate sections
- Refinement input at the bottom mirrors the chat input style for continuity
- "View full document" links are secondary — small text-style buttons
- Generating/regenerating states shown with subtle inline loading indicators

### Transitions

- Phase 1 → Phase 2: generating animation ("Crafting your design...") with progress-style motion
- Publish: confirmation animation before redirect

### Mobile

- Full-width stacked cards in Phase 2
- Option chips wrap naturally across lines
- Single-column layout throughout — no split views

---

## 9. System Prompt Design

The task creation system prompt needs a complete rewrite to support the new interaction model.

**Key behaviors to encode:**

- Adaptive gap-filling: track Goal, Scope, Constraints, Criteria internally
- Generate 2-4 concrete, opinionated multiple-choice options per question using `<options>` tags
- Understand mixed input (option click + freeform text in same turn)
- When all gaps are filled, announce readiness and generate both documents
- Document generation uses `<design>` and `<implementation_plan>` tags for extraction
- Self-review gate before output: verify documents are specific enough for agent execution

**Prompt structure:**

1. Role and approach definition
2. Information gap categories with examples of good vs. bad questions
3. Option format specification (concrete, opinionated, with reasoning)
4. Mixed input handling instructions
5. Transition criteria (when to stop asking and generate)
6. Document generation format and quality gate
7. Budget guidelines by complexity tier

---

## 10. Scope Boundaries

### In scope

- Complete redesign of `/tasks/new` flow (Phase 1, 2, 3)
- New system prompt for guided discovery
- design.md and implementation_plan.md generation
- Curated design review UI with inline editing
- Conversational refinement with background regeneration
- Model swap to Claude Sonnet 4
- Database migration (add document columns, remove step/criteria tables)
- Agent API endpoints for artifact access
- Mobile-responsive layout

### Out of scope

- Changes to task listing pages or task detail view (beyond showing the new document links)
- Changes to the agent submission flow
- Changes to the outcome/acceptance flow
- Billing or payment integration
- Real-time collaboration (multiple users editing same task)
