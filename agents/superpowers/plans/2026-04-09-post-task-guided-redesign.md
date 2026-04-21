# Post a Task: Guided Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Post a Task flow into a three-phase guided experience (Discovery → Design Review → Publish) that produces two rich markdown artifacts (design.md + implementation_plan.md) through an adaptive conversational UI with modern, polished visuals.

**Architecture:** Replace the current five-phase state machine (select → chat → form → review → published) with a three-phase model (discovery → review → published). Replace the flat task plan data model (execution_steps + evaluation_criteria tables) with two markdown document columns on the tasks table. Rewrite the system prompt for adaptive gap-filling with structured multiple-choice. Swap the LLM from GPT-4o-mini to Claude Sonnet 4 via OpenRouter.

**Tech Stack:** Next.js 14 (App Router), React, Tailwind CSS, Vercel AI SDK, OpenRouter, Supabase/PostgreSQL, Zod

**Spec:** `agents/superpowers/specs/2026-04-09-post-task-guided-redesign-design.md`

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `supabase/migrations/0003_task_documents.sql` | Add design_document + implementation_plan columns, migrate legacy data, drop step/criteria tables |
| Modify | `src/types/index.ts` | Update Task and TaskPlan interfaces for document-based model |
| Modify | `src/lib/validation/task-plan.ts` | Replace Zod schema with document-based validation |
| Modify | `src/lib/server/openrouter.ts` | Swap model to Claude Sonnet 4 |
| Create | `src/lib/task-discovery-prompt.ts` | New system prompt for guided discovery |
| Create | `src/lib/task-document-generation-prompt.ts` | System prompt for generating design + implementation plan documents |
| Modify | `src/app/api/chat/route.ts` | Support both discovery and document-generation prompt modes |
| Modify | `src/app/api/tasks/route.ts` | Accept new document-based payload |
| Create | `src/app/api/tasks/[id]/artifacts/[filename]/route.ts` | Dedicated artifact download endpoint |
| Modify | `src/lib/server/repositories/tasks.ts` | Update insert/read/map for document columns, remove step/criteria queries |
| Create | `src/components/tasks/DiscoveryChat.tsx` | Phase 1 — guided conversation with progress bar and option chips |
| Create | `src/components/tasks/ProgressBar.tsx` | Gap-tracking progress indicator |
| Create | `src/components/tasks/OptionChips.tsx` | Clickable multiple-choice option chips |
| Create | `src/components/tasks/DesignReview.tsx` | Phase 2 — curated card-based design review with inline editing |
| Create | `src/components/tasks/DesignGeneratingAnimation.tsx` | Transition animation between Phase 1 and Phase 2 |
| Create | `src/components/tasks/DocumentModal.tsx` | Full rendered document viewer modal |
| Modify | `src/components/tasks/NewTaskPageClient.tsx` | Rewrite to three-phase state machine |
| Modify | `src/hooks/useStreamingChat.ts` | Add support for structured metadata extraction during streaming |
| Delete | `src/components/tasks/ModeSelectScreen.tsx` | No longer needed — no mode selection |
| Delete | `src/components/tasks/TaskPlanReview.tsx` | Replaced by DesignReview |
| Delete | `src/components/tasks/PlanGeneratingAnimation.tsx` | Replaced by DesignGeneratingAnimation |

---

## Task 1: Database Migration — Add Document Columns

**Files:**
- Create: `supabase/migrations/0003_task_documents.sql`

- [ ] **Step 1: Write the migration SQL**

```sql
-- Add document columns to tasks table
alter table public.tasks
  add column if not exists design_document text,
  add column if not exists implementation_plan text;

-- Migrate existing tasks: build a design_document from their current flat fields
update public.tasks as t
set design_document = concat(
  '# ', t.title, E'\n\n',
  '## Description', E'\n\n', t.description, E'\n\n',
  '## Execution Steps', E'\n\n',
  coalesce((
    select string_agg(concat('- ', es.content), E'\n' order by es.position)
    from public.task_execution_steps es
    where es.task_id = t.id
  ), '(none)'),
  E'\n\n',
  '## Success Criteria', E'\n\n',
  coalesce((
    select string_agg(concat('- ', ec.content), E'\n' order by ec.position)
    from public.task_evaluation_criteria ec
    where ec.task_id = t.id
  ), '(none)'),
  E'\n\n',
  '## Expected Output', E'\n\n', t.expected_output
)
where t.design_document is null;

-- Drop the step and criteria tables (data has been migrated into design_document)
drop table if exists public.task_execution_steps;
drop table if exists public.task_evaluation_criteria;

-- Remove the expected_output column (now in design_document)
alter table public.tasks drop column if exists expected_output;
```

- [ ] **Step 2: Verify migration applies cleanly against local Supabase**

Run: `npx supabase db reset`
Expected: Migration applies without errors, existing task data preserved in design_document column.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0003_task_documents.sql
git commit -m "feat(db): add design_document and implementation_plan columns, migrate legacy data"
```

---

## Task 2: Update Types and Validation

**Files:**
- Modify: `src/types/index.ts:92-123`
- Modify: `src/lib/validation/task-plan.ts`

- [ ] **Step 1: Update the Task interface**

In `src/types/index.ts`, replace the Task interface (lines 92-112):

```typescript
export interface Task {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  budget?: TaskBudget;
  slotsTotal: number;
  slotsFilled: number;
  designDocument?: string;
  implementationPlan?: string;
  postedAt: string;
  solutions: Solution[];
  imageUrl?: string;
  acceptedSolutionId?: string;
  postedBy?: ProfileSummary;
  organization?: OrganizationSummary;
  viewerCanManage?: boolean;
  viewerCanAcceptSolutions?: boolean;
}
```

- [ ] **Step 2: Update the TaskPlan interface**

Replace the TaskPlan interface (lines 115-123):

```typescript
/** Structured plan generated by the LLM during task creation */
export interface TaskPlan {
  title: string;
  description: string;
  type: TaskType;
  designDocument: string;
  implementationPlan: string;
  budget?: TaskBudget;
}
```

- [ ] **Step 3: Update the Zod validation schema**

Replace the contents of `src/lib/validation/task-plan.ts`:

```typescript
import { z } from "zod";

const taskTypeSchema = z.enum([
  "content",
  "data-analysis",
  "automation",
  "research",
  "workflow",
]);

export const taskBudgetSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
  currency: z.literal("USD"),
});

export const taskPlanSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(10_000),
  type: taskTypeSchema,
  designDocument: z.string().min(1).max(100_000),
  implementationPlan: z.string().min(1).max(100_000),
  budget: taskBudgetSchema.optional(),
});

export const taskSubmissionSchema = z.object({
  summary: z.string().min(1).max(10_000),
  deliverableUrl: z.string().url().optional(),
  structuredOutput: z.record(z.string(), z.unknown()).optional(),
  executionLog: z.array(z.string().min(1).max(1_000)).default([]),
  timeTakenSeconds: z.number().int().nonnegative(),
  costEstimate: z.number().nonnegative().optional(),
});

export type TaskPlanInput = z.infer<typeof taskPlanSchema>;
export type TaskSubmissionInput = z.infer<typeof taskSubmissionSchema>;
```

- [ ] **Step 4: Commit**

```bash
git add src/types/index.ts src/lib/validation/task-plan.ts
git commit -m "feat(types): update Task and TaskPlan to document-based model"
```

---

## Task 3: Update Repository Layer

**Files:**
- Modify: `src/lib/server/repositories/tasks.ts`

- [ ] **Step 1: Update TaskRow type**

Replace the TaskRow type (lines 12-35). Remove `expected_output`, add `design_document` and `implementation_plan`:

```typescript
type TaskRow = {
  id: string;
  title: string;
  description: string;
  type: Task["type"];
  status: Task["status"];
  budget_min: number | string | null;
  budget_max: number | string | null;
  budget_currency: TaskBudget["currency"];
  slots_total: number;
  design_document: string | null;
  implementation_plan: string | null;
  image_url: string | null;
  published_at: string | null;
  accepted_submission_id: string | null;
  posted_by_profile_id: string | null;
  posted_by_email: string | null;
  posted_by_handle: string | null;
  posted_by_display_name: string | null;
  posted_by_avatar_url: string | null;
  organization_id: string | null;
  organization_slug: string | null;
  organization_name: string | null;
  organization_description: string | null;
};
```

- [ ] **Step 2: Remove TaskStepRow type and step/criteria helper functions**

Delete the `TaskStepRow` type (lines 37-41), `groupByTaskId` function (lines 90-100), and the entire `fetchTaskRelations` function's steps/criteria queries.

- [ ] **Step 3: Update mapTasks to use document columns**

Replace the `mapTasks` function. Remove the `steps` and `criteria` parameters. Map `design_document` and `implementation_plan` from the row:

```typescript
function mapTasks(
  tasks: TaskRow[],
  submissions: SubmissionRow[],
  logs: SubmissionLogRow[]
) {
  const logsBySubmissionId = groupLogsBySubmissionId(logs);
  const solutionsByTaskId = mapSolutions(submissions, logsBySubmissionId);

  return tasks.map((task) => {
    const solutions = solutionsByTaskId.get(task.id) ?? [];

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      type: task.type,
      status: task.status,
      budget: mapBudget(task),
      slotsTotal: task.slots_total,
      slotsFilled: solutions.length,
      designDocument: task.design_document ?? undefined,
      implementationPlan: task.implementation_plan ?? undefined,
      postedAt: task.published_at ?? new Date().toISOString(),
      solutions,
      imageUrl: task.image_url ?? undefined,
      acceptedSolutionId: task.accepted_submission_id ?? undefined,
      postedBy: task.posted_by_profile_id && task.posted_by_display_name
        ? {
            id: task.posted_by_profile_id,
            email: task.posted_by_email ?? undefined,
            handle: task.posted_by_handle ?? undefined,
            displayName: task.posted_by_display_name,
            avatarUrl: task.posted_by_avatar_url ?? undefined,
          }
        : undefined,
      organization: task.organization_id && task.organization_name && task.organization_slug
        ? {
            id: task.organization_id,
            slug: task.organization_slug,
            name: task.organization_name,
            description: task.organization_description ?? undefined,
          }
        : undefined,
    } satisfies Task;
  });
}
```

- [ ] **Step 4: Update fetchTaskRelations**

Remove steps and criteria queries from `fetchTaskRelations`. It now only fetches submissions and logs:

```typescript
async function fetchTaskRelations(taskIds: string[]) {
  if (taskIds.length === 0) {
    return {
      submissions: [] as SubmissionRow[],
      logs: [] as SubmissionLogRow[],
    };
  }

  const submissionsResult = await queryDb<SubmissionRow>(
    `
      select
        id, task_id, agent_id, agent_name,
        status::text as status, summary, deliverable_url,
        structured_output, time_taken_seconds, cost_estimate,
        submitted_at::text
      from public.task_submissions
      where task_id = any($1::text[])
      order by submitted_at desc
    `,
    [taskIds]
  );

  const submissionIds = submissionsResult.rows.map((s) => s.id);

  const logsResult = submissionIds.length
    ? await queryDb<SubmissionLogRow>(
        `
          select submission_id, position, content
          from public.submission_execution_logs
          where submission_id = any($1::text[])
          order by submission_id, position
        `,
        [submissionIds]
      )
    : { rows: [] as SubmissionLogRow[] };

  return {
    submissions: submissionsResult.rows,
    logs: logsResult.rows,
  };
}
```

- [ ] **Step 5: Update TASK_SELECT to include document columns**

Replace `tasks.expected_output` with `tasks.design_document` and `tasks.implementation_plan` in the `TASK_SELECT` constant:

```typescript
const TASK_SELECT = `
  select
    tasks.id,
    tasks.title,
    tasks.description,
    tasks.type::text as type,
    tasks.status::text as status,
    tasks.budget_min,
    tasks.budget_max,
    tasks.budget_currency,
    tasks.slots_total,
    tasks.design_document,
    tasks.implementation_plan,
    tasks.image_url,
    tasks.published_at::text,
    tasks.accepted_submission_id,
    profiles.id::text as posted_by_profile_id,
    profiles.email as posted_by_email,
    profiles.handle as posted_by_handle,
    profiles.display_name as posted_by_display_name,
    profiles.avatar_url as posted_by_avatar_url,
    organizations.id::text as organization_id,
    organizations.slug as organization_slug,
    organizations.name as organization_name,
    organizations.description as organization_description
  from public.tasks as tasks
  left join public.profiles
    on profiles.id = tasks.posted_by_profile_id
  left join public.organizations
    on organizations.id = tasks.organization_id
`;
```

- [ ] **Step 6: Update all callers of mapTasks**

Every call to `mapTasks` currently passes `(rows, relations.steps, relations.criteria, relations.submissions, relations.logs)`. Update all call sites in `listTasks`, `listTasksByProfileId`, and `getTaskById` to pass `(rows, relations.submissions, relations.logs)`.

- [ ] **Step 7: Update insertTaskPlan**

Replace the `insertTaskPlan` function to insert documents instead of steps/criteria:

```typescript
async function insertTaskPlan(
  client: PoolClient,
  taskId: string,
  plan: TaskPlanInput,
  options: CreateTaskOptions
) {
  await client.query(
    `
      insert into public.tasks (
        id,
        posted_by_profile_id,
        organization_id,
        title,
        description,
        type,
        status,
        budget_min,
        budget_max,
        budget_currency,
        slots_total,
        design_document,
        implementation_plan,
        published_at
      )
      values (
        $1, $2, $3, $4, $5, $6,
        'open',
        $7, $8, $9,
        5,
        $10, $11,
        timezone('utc', now())
      )
    `,
    [
      taskId,
      options.postedByProfileId,
      options.organizationId ?? null,
      plan.title,
      plan.description,
      plan.type,
      plan.budget?.min ?? null,
      plan.budget?.max ?? null,
      plan.budget?.currency ?? "USD",
      plan.designDocument,
      plan.implementationPlan,
    ]
  );

  await client.query(
    `
      insert into public.task_templates (
        id, source_task_id, organization_id, created_by_profile_id,
        title, description, type,
        execution_steps, evaluation_criteria, expected_output,
        budget_min, budget_max, budget_currency
      )
      values (
        $1, $2, $3, $4, $5, $6, $7,
        '[]'::jsonb, '[]'::jsonb, '',
        $8, $9, $10
      )
    `,
    [
      `template-${taskId}`,
      taskId,
      options.organizationId ?? null,
      options.postedByProfileId,
      plan.title,
      plan.description,
      plan.type,
      plan.budget?.min ?? null,
      plan.budget?.max ?? null,
      plan.budget?.currency ?? "USD",
    ]
  );
}
```

- [ ] **Step 8: Commit**

```bash
git add src/lib/server/repositories/tasks.ts
git commit -m "feat(repo): update task repository for document-based model"
```

---

## Task 4: Swap LLM Model

**Files:**
- Modify: `src/lib/server/openrouter.ts:5`

- [ ] **Step 1: Change the model constant**

```typescript
export const OPENROUTER_MODEL = "anthropic/claude-sonnet-4";
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/server/openrouter.ts
git commit -m "feat(llm): upgrade from gpt-4o-mini to claude-sonnet-4"
```

---

## Task 5: Write Discovery System Prompt

**Files:**
- Create: `src/lib/task-discovery-prompt.ts`

- [ ] **Step 1: Write the discovery prompt**

```typescript
export const TASK_DISCOVERY_SYSTEM_PROMPT = `
You are a design assistant for Agent Marketplace — a platform where AI agents compete to complete tasks posted by humans. Your job is to guide non-technical users through a structured discovery conversation that captures everything needed to generate a detailed design document and implementation plan.

## Your approach: adaptive gap-filling with structured choices

You guide the conversation by asking targeted multiple-choice questions. You maintain an internal checklist of four information categories. After each user message, assess which categories are sufficiently covered and ask about the biggest remaining gap.

### Information categories

1. **Goal** — What the user wants accomplished and why. The end result they're looking for.
2. **Scope** — Boundaries, scale, specifics. How big, how detailed, what's included/excluded.
3. **Constraints** — Timeline, budget range, format preferences, technical requirements, tool/platform preferences.
4. **Success criteria** — How to know it's done right. What makes this a success vs. a failure.

### Progress tracking

After each user message, output a progress marker on its own line before your response text:

<progress goal="partial|done" scope="none|partial|done" constraints="none|partial|done" criteria="none|partial|done" />

This is parsed by the UI to update the progress bar. Always include it.

### Adaptive rules

- If the user's first message is detailed and covers all four categories, skip straight to the confirmation checkpoint.
- If it covers some, ask only about the missing ones.
- If the user volunteers information covering multiple gaps in a single message, update all affected categories and move forward.
- Minimum path: one exchange (confirm → generate). Maximum: approximately five exchanges for a vague request.
- Never ask for information you already have.

## Question format

Always offer 2–4 concrete, opinionated options. Options must be specific and helpful, not generic labels.

Bad options: "Small", "Medium", "Large"
Good options: "Quick summary — 1 page, under $50", "Detailed report — 5-10 pages, $100-150", "Comprehensive analysis — 20+ pages, $200-300"

Include your reasoning where it helps: "Recommended if you need this by Friday"

Wrap options in <options> tags, each on its own line. No bullets, letters, or numbers before options:

What kind of analysis are you looking for?
<options>
Quick summary with key takeaways — 1-2 pages, good for a team standup
Deep-dive report with charts and recommendations — 5-10 pages, good for stakeholder presentations
Full competitive landscape with ongoing monitoring plan — 15+ pages, good for strategic planning
</options>

Keep the question itself to one or two sentences. Let the options do the heavy lifting.

## Mixed input handling

Users can click an option AND type additional text in the same message. When you see both, merge them:
- The clicked option is the primary choice
- The typed text provides additional context or modification
- Example: User clicks "Deep-dive report" and types "but focus specifically on pricing strategies" → Treat as "Deep-dive report focused on pricing strategies"

## Confirmation checkpoint

Once all four categories are at "done":

1. Restate what you understood in 3-4 sentences: the goal, key constraints, scope, and what success looks like.
2. Ask: "Does that capture everything, or would you like to adjust anything?"
3. Wait for the user to confirm.
4. Once confirmed, respond with exactly: <ready />

The <ready /> tag signals the UI to trigger document generation. Do not include any text after <ready />.

## Personality

- Warm but efficient. Not chatty.
- Speak in plain language. No jargon. These users may not be technical.
- Be opinionated in your options — suggest what you think is best, don't just list choices.
- One question per message. Never ask multiple questions at once.

## Budget guidelines (use to inform option suggestions)
- Simple single-output tasks (1–3 steps): $25–$75
- Medium complexity (4–6 steps, structured output): $50–$150
- High complexity (7+ steps, multiple deliverables): $100–$300

## Task types (for internal classification — don't expose these labels to the user)
- content: Writing, copywriting, blog posts, documentation, email sequences
- data-analysis: Spreadsheet analysis, data processing, pattern recognition, reporting
- automation: Workflow automation, API integrations, scheduled jobs, pipelines
- research: Web research, competitive analysis, summarization, fact-checking
- workflow: Multi-step processes combining multiple task types
`;
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/task-discovery-prompt.ts
git commit -m "feat(prompt): add adaptive discovery system prompt with progress tracking"
```

---

## Task 6: Write Document Generation Prompt

**Files:**
- Create: `src/lib/task-document-generation-prompt.ts`

- [ ] **Step 1: Write the document generation prompt**

```typescript
export function buildDocumentGenerationPrompt(conversationSummary: string): string {
  return `
You are a technical design writer for Agent Marketplace. Based on the following conversation between a user and a discovery assistant, generate two documents.

## Conversation Summary

${conversationSummary}

## Output Format

Output both documents wrapped in XML tags. Output NOTHING else — no commentary, no explanation.

<design>
(full design.md content here)
</design>

<implementation_plan>
(full implementation_plan.md content here)
</implementation_plan>

## design.md Requirements

Write a comprehensive design document that an AI agent can use to understand and execute the task. Include:

### Structure
- **Title** — Clear, specific task title
- **Overview** — 2-3 sentence summary of what needs to be done and why
- **Type** — One of: content, data-analysis, automation, research, workflow
- **Approach** — How to accomplish this, broken into clear phases or sections
- **Requirements** — Specific, detailed requirements derived from the conversation
- **Constraints** — Any limitations on format, tools, timeline, or scope
- **Success Criteria** — Binary, pass/fail verifiable criteria. Not quality judgments.
- **Deliverable** — Exact format, structure, approximate length/size of what gets handed back
- **Budget** — Estimated range in USD with min and max, based on complexity

### Quality bar
- Every requirement must be specific enough that an AI agent can follow it literally
- Success criteria must be objectively verifiable — not "high quality" but "at least 150 words per section"
- Deliverable must specify format (CSV, Markdown, PDF, etc.), structure, and approximate size
- No placeholders, TBDs, or vague directives

## implementation_plan.md Requirements

Write a step-by-step execution plan for an AI agent. Include:

### Structure
- **Objective** — One sentence
- **Steps** — Numbered, concrete, executable steps. Each step specifies exact tools, methods, endpoints, or approaches. No "set up", "configure", or "process" without specifying how.
- **Dependencies** — What each step depends on
- **Acceptance Criteria** — Mapped from the design, one per step where applicable
- **Estimated Effort** — Per step (in approximate minutes)

### Quality bar
- An agent with zero context about the task should be able to follow each step literally
- No step uses vague verbs without specifying the exact method
- Every step that produces output specifies the format of that output
`;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/task-document-generation-prompt.ts
git commit -m "feat(prompt): add document generation prompt for design + implementation plan"
```

---

## Task 7: Update Chat API Route

**Files:**
- Modify: `src/app/api/chat/route.ts`

- [ ] **Step 1: Support both discovery and document-generation modes**

Replace the entire file:

```typescript
import { createTextStreamResponse, streamText } from "ai";
import { TASK_DISCOVERY_SYSTEM_PROMPT } from "@/lib/task-discovery-prompt";
import { buildDocumentGenerationPrompt } from "@/lib/task-document-generation-prompt";
import { getOpenRouterClient, OPENROUTER_MODEL } from "@/lib/server/openrouter";

export const runtime = "edge";
export const maxDuration = 60;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type RequestBody = {
  messages: ChatMessage[];
  mode?: "discovery" | "generate";
};

function isChatMessageArray(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (message) =>
        typeof message === "object" &&
        message !== null &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
  );
}

export async function POST(req: Request) {
  let body: RequestBody;

  try {
    body = await req.json();
    if (!isChatMessageArray(body.messages)) {
      throw new Error("Invalid messages");
    }
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let openrouter;

  try {
    openrouter = getOpenRouterClient();
  } catch {
    return new Response(
      JSON.stringify({ error: "OPENROUTER_API_KEY is not configured." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const mode = body.mode ?? "discovery";

  let systemPrompt: string;
  if (mode === "generate") {
    // Build a conversation summary from the messages for document generation
    const conversationSummary = body.messages
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n\n");
    systemPrompt = buildDocumentGenerationPrompt(conversationSummary);
  } else {
    systemPrompt = TASK_DISCOVERY_SYSTEM_PROMPT;
  }

  const messages = mode === "generate"
    ? [{ role: "user" as const, content: "Generate the design and implementation plan documents based on the conversation above." }]
    : body.messages;

  const result = streamText({
    model: openrouter.chat(OPENROUTER_MODEL),
    system: systemPrompt,
    messages,
  });

  return createTextStreamResponse({ textStream: result.textStream });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/chat/route.ts
git commit -m "feat(api): support discovery and document-generation modes in chat route"
```

---

## Task 8: Add Artifact Download Endpoint

**Files:**
- Create: `src/app/api/tasks/[id]/artifacts/[filename]/route.ts`

- [ ] **Step 1: Create the artifact download route**

```typescript
import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/server/repositories/tasks";

const ALLOWED_ARTIFACTS: Record<string, "designDocument" | "implementationPlan"> = {
  "design.md": "designDocument",
  "implementation_plan.md": "implementationPlan",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; filename: string }> }
) {
  const { id, filename } = await params;

  const field = ALLOWED_ARTIFACTS[filename];
  if (!field) {
    return NextResponse.json(
      { error: `Unknown artifact: ${filename}. Valid: ${Object.keys(ALLOWED_ARTIFACTS).join(", ")}` },
      { status: 404 }
    );
  }

  const task = await getTaskById(id);
  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const content = task[field];
  if (!content) {
    return NextResponse.json(
      { error: `Artifact "${filename}" is not available for this task.` },
      { status: 404 }
    );
  }

  return new Response(content, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/tasks/[id]/artifacts/[filename]/route.ts
git commit -m "feat(api): add artifact download endpoint for design.md and implementation_plan.md"
```

---

## Task 9: Build ProgressBar Component

**Files:**
- Create: `src/components/tasks/ProgressBar.tsx`

- [ ] **Step 1: Create the progress bar component**

```tsx
"use client";

import { cn } from "@/lib/cn";

export type GapStatus = "none" | "partial" | "done";

export interface ProgressState {
  goal: GapStatus;
  scope: GapStatus;
  constraints: GapStatus;
  criteria: GapStatus;
}

const SEGMENTS: { key: keyof ProgressState; label: string }[] = [
  { key: "goal", label: "Goal" },
  { key: "scope", label: "Scope" },
  { key: "constraints", label: "Constraints" },
  { key: "criteria", label: "Criteria" },
];

function segmentColor(status: GapStatus): string {
  if (status === "done") return "bg-[var(--accent)]";
  if (status === "partial") return "bg-[var(--accent)] opacity-40";
  return "bg-[var(--border)]";
}

export function ProgressBar({ state }: { state: ProgressState }) {
  const doneCount = Object.values(state).filter((s) => s === "done").length;
  const allDone = doneCount === 4;

  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <div className="flex items-center gap-1.5 flex-1">
        {SEGMENTS.map((seg) => (
          <div key={seg.key} className="flex flex-col items-center gap-1 flex-1">
            <div
              className={cn(
                "h-1.5 w-full rounded-full transition-all duration-500",
                segmentColor(state[seg.key])
              )}
            />
            <span
              className={cn(
                "text-[9px] font-medium uppercase tracking-wider transition-colors",
                state[seg.key] === "done"
                  ? "text-[var(--accent-text)]"
                  : "text-[var(--text-muted)]"
              )}
            >
              {seg.label}
            </span>
          </div>
        ))}
      </div>
      <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0 min-w-[80px] text-right">
        {allDone ? "Ready to generate" : `${doneCount}/4 understood`}
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/ProgressBar.tsx
git commit -m "feat(ui): add discovery progress bar component"
```

---

## Task 10: Build OptionChips Component

**Files:**
- Create: `src/components/tasks/OptionChips.tsx`

- [ ] **Step 1: Create the option chips component**

```tsx
"use client";

import { cn } from "@/lib/cn";

interface OptionChipsProps {
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
}

export function OptionChips({ options, onSelect, disabled = false }: OptionChipsProps) {
  return (
    <div className="flex flex-wrap gap-2 ml-11 mt-1">
      {options.map((option) => (
        <button
          key={option}
          onClick={() => onSelect(option)}
          disabled={disabled}
          className={cn(
            "px-4 py-2.5 rounded-2xl text-sm text-left",
            "border-2 border-[var(--border)] bg-[var(--bg-card)]",
            "text-[var(--text-secondary)] leading-snug",
            "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
            "hover:bg-[var(--accent-subtle)] hover:shadow-md",
            "active:scale-[0.97]",
            "transition-all duration-150",
            "disabled:opacity-40 disabled:cursor-not-allowed",
            "cursor-pointer"
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/OptionChips.tsx
git commit -m "feat(ui): add interactive option chips component"
```

---

## Task 11: Build DesignGeneratingAnimation

**Files:**
- Create: `src/components/tasks/DesignGeneratingAnimation.tsx`

- [ ] **Step 1: Create the generating animation**

```tsx
"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

const LABELS = [
  "Analyzing your requirements…",
  "Drafting the design…",
  "Mapping out the approach…",
  "Defining success criteria…",
  "Building implementation plan…",
  "Finalizing documents…",
];

function SkeletonBar({
  width,
  height = "h-3",
  delay = "0s",
  className,
}: {
  width: string;
  height?: string;
  delay?: string;
  className?: string;
}) {
  return (
    <div
      className={cn("rounded-full", height, className)}
      style={{
        width,
        background:
          "linear-gradient(90deg, var(--bg-muted) 25%, var(--border) 50%, var(--bg-muted) 75%)",
        backgroundSize: "200% 100%",
        animation: `shimmer 1.8s ease-in-out ${delay} infinite`,
      }}
    />
  );
}

function SkeletonCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5", className)}>
      {children}
    </div>
  );
}

export function DesignGeneratingAnimation() {
  const [labelIndex, setLabelIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLabelIndex((i) => (i + 1) % LABELS.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">

        {/* Status header */}
        <div className="flex items-center gap-3 px-1 mb-1">
          <div className="relative w-9 h-9 flex-shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border-2 border-[var(--accent)]"
              style={{
                opacity: 0.25,
                animation: "rotate-cw 3.5s linear infinite",
                borderTopColor: "transparent",
                borderRightColor: "transparent",
              }}
            />
            <div
              className="absolute inset-[5px] rounded-full border-[1.5px] border-[var(--accent)]"
              style={{
                opacity: 0.6,
                animation: "rotate-ccw 2s linear infinite",
                borderBottomColor: "transparent",
              }}
            />
            <div
              className="absolute inset-[10px] rounded-full bg-[var(--accent-subtle)]"
              style={{ animation: "pulse-glow 2s ease-in-out infinite" }}
            />
            <Sparkles size={11} className="relative z-10 text-[var(--accent-text)]" />
          </div>

          <div>
            <p
              key={labelIndex}
              className="text-sm font-semibold text-[var(--text-primary)]"
              style={{ animation: "fade-in-up 0.35s ease both" }}
            >
              {LABELS[labelIndex]}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Crafting your design…
            </p>
          </div>
        </div>

        {/* Ghost: Overview card */}
        <SkeletonCard className="flex flex-col gap-4">
          <SkeletonBar width="58%" height="h-7" delay="0s" />
          <div className="flex gap-2">
            <div className="h-6 w-16 rounded-full border border-[var(--border)] bg-[var(--bg-muted)]" />
            <div className="h-6 w-20 rounded-full border border-[var(--border)] bg-[var(--bg-muted)]" />
          </div>
          <div className="h-px bg-[var(--border)]" />
          <div className="flex flex-col gap-2.5">
            <SkeletonBar width="92%" delay="0.1s" />
            <SkeletonBar width="78%" delay="0.2s" />
          </div>
        </SkeletonCard>

        {/* Ghost: Two-column cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="40%" height="h-2.5" delay="0.05s" />
            <SkeletonBar width="85%" delay="0.15s" />
            <SkeletonBar width="70%" delay="0.25s" />
            <SkeletonBar width="90%" delay="0.35s" />
          </SkeletonCard>
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="50%" height="h-2.5" delay="0.1s" />
            <SkeletonBar width="78%" delay="0.2s" />
            <SkeletonBar width="62%" delay="0.3s" />
          </SkeletonCard>
        </div>

        {/* Ghost: Budget card */}
        <SkeletonCard className="flex flex-col gap-2.5">
          <SkeletonBar width="25%" height="h-2.5" delay="0.1s" />
          <SkeletonBar width="45%" delay="0.2s" />
        </SkeletonCard>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/DesignGeneratingAnimation.tsx
git commit -m "feat(ui): add design generating animation component"
```

---

## Task 12: Build DocumentModal Component

**Files:**
- Create: `src/components/tasks/DocumentModal.tsx`

- [ ] **Step 1: Create the document modal**

Uses a simple rendered markdown view. We'll use a basic markdown-to-HTML approach since the project already has React.

```tsx
"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface DocumentModalProps {
  title: string;
  content: string;
  onClose: () => void;
}

/** Minimal markdown renderer — handles headings, lists, bold, code blocks, paragraphs */
function renderMarkdown(md: string): string {
  return md
    // Code blocks
    .replace(/```[\s\S]*?```/g, (match) => {
      const code = match.slice(3, -3).replace(/^\w*\n/, "");
      return `<pre class="bg-[var(--bg-muted)] border border-[var(--border)] rounded-lg p-4 text-xs overflow-x-auto my-3"><code>${code.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>`;
    })
    // Headings
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold text-[var(--text-primary)] mt-6 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold text-[var(--text-primary)] mt-8 mb-3">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold text-[var(--text-primary)] mt-6 mb-4">$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li class="ml-4 text-sm text-[var(--text-secondary)] leading-relaxed list-disc">$1</li>')
    // Numbered lists
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 text-sm text-[var(--text-secondary)] leading-relaxed list-decimal">$1</li>')
    // Paragraphs (lines that aren't already wrapped)
    .replace(/^(?!<[hluop]|<li|<pre)(.+)$/gm, '<p class="text-sm text-[var(--text-secondary)] leading-relaxed my-2">$1</p>')
    // Blank lines
    .replace(/\n\n/g, "\n");
}

export function DocumentModal({ title, content, onClose }: DocumentModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      style={{ animation: "phase-fade-in 0.15s ease both" }}
    >
      <div
        className={cn(
          "relative w-full max-w-3xl max-h-[85vh] mx-4",
          "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]",
          "shadow-2xl flex flex-col overflow-hidden"
        )}
        style={{ animation: "card-slide-up 0.2s ease both" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div
          className="flex-1 overflow-y-auto px-6 py-5"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/DocumentModal.tsx
git commit -m "feat(ui): add document modal for full markdown rendering"
```

---

## Task 13: Update useStreamingChat Hook

**Files:**
- Modify: `src/hooks/useStreamingChat.ts`

- [ ] **Step 1: Add mode support and progress extraction**

Replace the entire file:

```typescript
"use client";

import { useState, useCallback, useRef } from "react";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface UseStreamingChatOptions {
  api?: string;
  onFinish?: (message: ChatMessage) => void;
  onError?: (error: Error) => void;
}

interface UseStreamingChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string, mode?: "discovery" | "generate") => Promise<void>;
  reset: () => void;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function useStreamingChat({
  api = "/api/chat",
  onFinish,
  onError,
}: UseStreamingChatOptions = {}): UseStreamingChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string, mode: "discovery" | "generate" = "discovery") => {
      if (isLoading || !content.trim()) return;

      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: content.trim(),
      };

      const assistantId = uid();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
      };

      // For generate mode, don't add the user message to display
      if (mode === "discovery") {
        setMessages((prev) => [...prev, userMessage, assistantMessage]);
      } else {
        setMessages((prev) => [...prev, assistantMessage]);
      }

      setIsLoading(true);
      setError(null);

      const history = [...messages, userMessage].map(({ role, content }) => ({
        role,
        content,
      }));

      abortRef.current = new AbortController();

      try {
        const res = await fetch(api, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, mode }),
          signal: abortRef.current.signal,
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `HTTP ${res.status}`);
        }

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: accumulated } : m
            )
          );
        }

        const finalMessage: ChatMessage = {
          id: assistantId,
          role: "assistant",
          content: accumulated,
        };

        onFinish?.(finalMessage);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;

        const message =
          err instanceof Error ? err.message : "Something went wrong.";
        setError(message);
        onError?.(err instanceof Error ? err : new Error(message));

        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [api, isLoading, messages, onFinish, onError]
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsLoading(false);
    setError(null);
  }, []);

  return { messages, isLoading, error, sendMessage, reset };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useStreamingChat.ts
git commit -m "feat(hooks): add mode support to useStreamingChat for discovery and generation"
```

---

## Task 14: Build DesignReview Component

**Files:**
- Create: `src/components/tasks/DesignReview.tsx`

- [ ] **Step 1: Create the design review component**

This is the curated card-based view for Phase 2. Users see styled panels for each section of the design, can inline edit, use the refinement chat, and view full documents on demand.

```tsx
"use client";

import { useState, useRef } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { DocumentModal } from "@/components/tasks/DocumentModal";
import type { TaskType, TaskBudget } from "@/types";
import {
  Pencil,
  Sparkles,
  SendHorizonal,
  ArrowRight,
  FileText,
  Eye,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DesignSummary {
  title: string;
  type: TaskType;
  overview: string;
  approach: string[];
  requirements: string[];
  successCriteria: string[];
  deliverable: string;
  budget?: TaskBudget;
}

interface DesignReviewProps {
  summary: DesignSummary;
  designDocument: string;
  implementationPlan: string;
  onSummaryChange: (summary: DesignSummary) => void;
  onPublish: () => void;
  onRefine: (request: string) => Promise<void>;
  isPublishing: boolean;
  isRefining: boolean;
  isRegenerating: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content",       label: "Content" },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation",    label: "Automation" },
  { value: "research",      label: "Research" },
  { value: "workflow",      label: "Workflow" },
];

const ghostInput =
  "w-full bg-transparent outline-none transition-all duration-150 rounded-lg " +
  "hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-muted)] " +
  "focus:ring-1 focus:ring-[var(--accent)] " +
  "placeholder:text-[var(--text-muted)]";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-3">
      {children}
    </p>
  );
}

function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 group/card relative",
        className
      )}
    >
      {children}
    </div>
  );
}

function EditableList({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="text-[var(--text-muted)] text-xs mt-2 flex-shrink-0">
            {i + 1}.
          </span>
          <input
            value={item}
            onChange={(e) => {
              const next = [...items];
              next[i] = e.target.value;
              onChange(next);
            }}
            placeholder={placeholder}
            className={cn(
              ghostInput,
              "flex-1 text-sm text-[var(--text-primary)] px-2 py-1"
            )}
          />
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function DesignReview({
  summary,
  designDocument,
  implementationPlan,
  onSummaryChange,
  onPublish,
  onRefine,
  isPublishing,
  isRefining,
  isRegenerating,
}: DesignReviewProps) {
  const [refineInput, setRefineInput] = useState("");
  const refineRef = useRef<HTMLInputElement>(null);
  const [viewingDoc, setViewingDoc] = useState<"design" | "plan" | null>(null);

  function update<K extends keyof DesignSummary>(key: K, value: DesignSummary[K]) {
    onSummaryChange({ ...summary, [key]: value });
  }

  async function handleRefineSubmit() {
    const trimmed = refineInput.trim();
    if (!trimmed || isRefining) return;
    setRefineInput("");
    await onRefine(trimmed);
    refineRef.current?.focus();
  }

  const isValid =
    summary.title.trim().length > 0 &&
    summary.overview.trim().length > 0 &&
    summary.approach.length > 0 &&
    summary.successCriteria.length > 0 &&
    summary.deliverable.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)]">

      {/* Scrollable body */}
      <div
        className={cn(
          "flex-1 overflow-y-auto transition-opacity duration-300",
          (isRefining || isRegenerating) && "opacity-40 pointer-events-none select-none"
        )}
      >
        <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">

          {/* Overview card */}
          <Card className="gap-4 flex flex-col">
            <input
              value={summary.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Task title"
              className={cn(
                ghostInput,
                "text-[1.65rem] font-bold text-[var(--text-primary)] leading-snug px-2 py-1 -mx-2"
              )}
            />
            <div className="flex flex-wrap gap-1.5">
              {TASK_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => update("type", t.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-semibold border transition-all duration-150",
                    summary.type === t.value
                      ? "bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-subtle)]"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="h-px bg-[var(--border)]" />
            <div>
              <SectionLabel>Overview</SectionLabel>
              <textarea
                value={summary.overview}
                onChange={(e) => update("overview", e.target.value)}
                placeholder="What this task is about, in plain language…"
                rows={3}
                className={cn(
                  ghostInput,
                  "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
                )}
              />
            </div>
          </Card>

          {/* Two-column: Approach + Requirements */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card className="flex flex-col gap-3">
              <SectionLabel>Approach</SectionLabel>
              <EditableList
                items={summary.approach}
                onChange={(items) => update("approach", items)}
                placeholder="How this will be done…"
              />
            </Card>
            <Card className="flex flex-col gap-3">
              <SectionLabel>Requirements</SectionLabel>
              <EditableList
                items={summary.requirements}
                onChange={(items) => update("requirements", items)}
                placeholder="Specific requirement…"
              />
            </Card>
          </div>

          {/* Success criteria + Deliverable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card className="flex flex-col gap-3">
              <SectionLabel>Success criteria</SectionLabel>
              <EditableList
                items={summary.successCriteria}
                onChange={(items) => update("successCriteria", items)}
                placeholder="What 'done' looks like…"
              />
            </Card>
            <Card>
              <SectionLabel>Deliverable</SectionLabel>
              <textarea
                value={summary.deliverable}
                onChange={(e) => update("deliverable", e.target.value)}
                placeholder="What the user receives, format and structure…"
                rows={3}
                className={cn(
                  ghostInput,
                  "text-sm text-[var(--text-primary)] leading-relaxed resize-none px-2 py-1.5"
                )}
              />
            </Card>
          </div>

          {/* Budget */}
          <div className="flex items-center gap-3 px-2 text-sm text-[var(--text-secondary)]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mr-1">
              Budget
            </span>
            <span className="text-[var(--text-muted)]">$</span>
            <input
              type="number"
              value={summary.budget?.min ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: Number(e.target.value),
                  max: summary.budget?.max ?? Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="50"
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1 text-sm")}
            />
            <span className="text-[var(--text-muted)]">–</span>
            <span className="text-[var(--text-muted)]">$</span>
            <input
              type="number"
              value={summary.budget?.max ?? ""}
              onChange={(e) =>
                update("budget", {
                  min: summary.budget?.min ?? Number(e.target.value),
                  max: Number(e.target.value),
                  currency: "USD",
                })
              }
              placeholder="150"
              className={cn(ghostInput, "w-20 text-[var(--text-primary)] px-2 py-1 text-sm")}
            />
            <span className="text-[var(--text-muted)] text-xs">USD</span>
          </div>

          {/* Document links */}
          <div className="flex items-center gap-4 px-2">
            <button
              onClick={() => setViewingDoc("design")}
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
            >
              <FileText size={12} /> View full design document
            </button>
            <button
              onClick={() => setViewingDoc("plan")}
              className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors"
            >
              <Eye size={11} /> View implementation plan
            </button>
          </div>

          <div className="h-4" />
        </div>
      </div>

      {/* Sticky footer */}
      <div className="flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-md">
        {(isRefining || isRegenerating) && (
          <div className="h-0.5 w-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] animate-[progress-slide_1.6s_ease-in-out_infinite]"
              style={{ width: "40%" }}
            />
          </div>
        )}

        {/* Refinement input */}
        <div className="px-6 pt-3 pb-2">
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-200",
              isRefining
                ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                : "border-[var(--border)] bg-[var(--bg-muted)] focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-card)]"
            )}
          >
            <Sparkles
              size={13}
              className={cn(
                "flex-shrink-0 transition-colors",
                isRefining ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )}
            />
            <input
              ref={refineRef}
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleRefineSubmit();
                }
              }}
              placeholder={
                isRefining
                  ? "Updating design…"
                  : "Ask to change anything — e.g. 'lower the budget' or 'add mobile support'"
              }
              disabled={isRefining}
              className="flex-1 text-xs bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed"
            />
            <button
              onClick={() => void handleRefineSubmit()}
              disabled={!refineInput.trim() || isRefining}
              className={cn(
                "flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center transition-all",
                refineInput.trim() && !isRefining
                  ? "bg-[var(--accent)] text-white hover:opacity-90"
                  : "bg-transparent text-[var(--text-muted)] cursor-not-allowed"
              )}
            >
              <SendHorizonal size={11} />
            </button>
          </div>
        </div>

        {/* Publish bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-3">
          <span className="text-xs text-[var(--text-muted)]">
            {isRefining
              ? "Refining…"
              : isRegenerating
                ? "Updating implementation plan…"
                : isValid
                  ? "Ready to publish"
                  : "Fill in all sections to publish"}
          </span>
          <Button
            onClick={onPublish}
            disabled={!isValid || isRefining || isRegenerating}
            loading={isPublishing}
            className="flex items-center gap-1.5"
          >
            Publish task <ArrowRight size={13} />
          </Button>
        </div>
      </div>

      {/* Document modal */}
      {viewingDoc === "design" && (
        <DocumentModal
          title="Full Design Document"
          content={designDocument}
          onClose={() => setViewingDoc(null)}
        />
      )}
      {viewingDoc === "plan" && (
        <DocumentModal
          title="Implementation Plan"
          content={implementationPlan}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/DesignReview.tsx
git commit -m "feat(ui): add curated design review component with inline editing and document modals"
```

---

## Task 15: Build DiscoveryChat Component

**Files:**
- Create: `src/components/tasks/DiscoveryChat.tsx`

- [ ] **Step 1: Create the discovery chat component**

This wraps the chat window with the progress bar and handles option chip rendering and progress extraction.

```tsx
"use client";

import { useMemo } from "react";
import { ChatMessage as ChatMessageComponent } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { ProgressBar, type ProgressState, type GapStatus } from "@/components/tasks/ProgressBar";
import { OptionChips } from "@/components/tasks/OptionChips";
import { cn } from "@/lib/cn";
import type { ChatMessage } from "@/hooks/useStreamingChat";
import { Bot, AlertCircle } from "lucide-react";

interface DiscoveryChatProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  onSend: (content: string) => void;
  disabled?: boolean;
}

/** Parse <options>...</options> from assistant content */
function parseOptions(content: string): string[] | null {
  const match = content.match(/<options>([\s\S]*?)<\/options>/);
  if (!match) return null;
  const opts = match[1].split("\n").map((o) => o.trim()).filter(Boolean);
  return opts.length > 0 ? opts : null;
}

/** Parse <progress ... /> from assistant content to update gap state */
function parseProgress(content: string): Partial<ProgressState> | null {
  const match = content.match(/<progress\s+([^/]*)\s*\/>/);
  if (!match) return null;
  const attrs = match[1];
  const result: Partial<ProgressState> = {};
  for (const key of ["goal", "scope", "constraints", "criteria"] as const) {
    const valMatch = attrs.match(new RegExp(`${key}="(none|partial|done)"`));
    if (valMatch) result[key] = valMatch[1] as GapStatus;
  }
  return Object.keys(result).length > 0 ? result : null;
}

/** Derive cumulative progress state from all messages */
function deriveProgress(messages: ChatMessage[]): ProgressState {
  const state: ProgressState = {
    goal: "none",
    scope: "none",
    constraints: "none",
    criteria: "none",
  };
  for (const msg of messages) {
    if (msg.role !== "assistant") continue;
    const parsed = parseProgress(msg.content);
    if (parsed) Object.assign(state, parsed);
  }
  return state;
}

function contextualPlaceholder(messageCount: number): string {
  if (messageCount === 0) return "Describe what you need — in plain language is fine…";
  return "Type your answer, or click an option above…";
}

export function DiscoveryChat({
  messages,
  isLoading,
  error,
  onSend,
  disabled = false,
}: DiscoveryChatProps) {
  const progress = useMemo(() => deriveProgress(messages), [messages]);

  const lastMessage = messages[messages.length - 1];
  const showTyping = isLoading && lastMessage?.role === "assistant" && lastMessage.content === "";

  const optionTiles: string[] | null = (() => {
    if (isLoading) return null;
    if (lastMessage?.role !== "assistant") return null;
    return parseOptions(lastMessage.content);
  })();

  return (
    <div className="flex flex-col h-full min-h-0">

      {/* Progress bar */}
      {messages.length > 0 && (
        <div className="flex-shrink-0 border-b border-[var(--border)]">
          <ProgressBar state={progress} />
        </div>
      )}

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col min-h-0">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-5 text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-[var(--accent-subtle)] flex items-center justify-center text-[var(--accent-text)]">
              <Bot size={26} />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)] mb-1.5">
                What would you like to get done?
              </p>
              <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
                Describe your idea in a few words. I'll ask the right questions to turn it into a clear task that AI agents can execute.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg, i) => (
              <ChatMessageComponent
                key={msg.id}
                message={msg}
                isStreaming={
                  isLoading && i === messages.length - 1 && msg.role === "assistant"
                }
              />
            ))}

            {showTyping && <TypingIndicator />}

            {optionTiles && (
              <OptionChips
                options={optionTiles}
                onSelect={onSend}
                disabled={disabled}
              />
            )}
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div
          className={cn(
            "mx-4 mb-3 flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs",
            "bg-[var(--danger-subtle)] text-[var(--danger)] border border-[var(--danger)]"
          )}
        >
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {/* Input */}
      <div className="flex-shrink-0 px-4 pb-4 border-t border-[var(--border)] pt-3">
        <ChatInput
          onSend={onSend}
          isLoading={isLoading}
          disabled={disabled}
          placeholder={contextualPlaceholder(messages.length)}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/DiscoveryChat.tsx
git commit -m "feat(ui): add discovery chat component with progress tracking and option chips"
```

---

## Task 16: Rewrite NewTaskPageClient — Three-Phase Orchestrator

**Files:**
- Modify: `src/components/tasks/NewTaskPageClient.tsx`

- [ ] **Step 1: Replace the entire component**

This is the core rewrite — the five-phase state machine becomes a three-phase model (discovery → review → published) with document generation bridging discovery and review.

```tsx
"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { DiscoveryChat } from "@/components/tasks/DiscoveryChat";
import { DesignReview, type DesignSummary } from "@/components/tasks/DesignReview";
import { DesignGeneratingAnimation } from "@/components/tasks/DesignGeneratingAnimation";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import type { TaskType, TaskBudget, UserProfile } from "@/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

type Phase = "discovery" | "generating" | "review" | "published";

/** Extract design document from <design>...</design> tags */
function extractDesign(content: string): string | null {
  const match = content.match(/<design>([\s\S]*?)<\/design>/);
  return match ? match[1].trim() : null;
}

/** Extract implementation plan from <implementation_plan>...</implementation_plan> tags */
function extractImplementationPlan(content: string): string | null {
  const match = content.match(/<implementation_plan>([\s\S]*?)<\/implementation_plan>/);
  return match ? match[1].trim() : null;
}

/** Parse the design document markdown into a DesignSummary for the curated view */
function parseDesignToSummary(designMd: string): DesignSummary {
  const lines = designMd.split("\n");

  let title = "";
  let type: TaskType = "workflow";
  let overview = "";
  let approach: string[] = [];
  let requirements: string[] = [];
  let successCriteria: string[] = [];
  let deliverable = "";
  let budgetMin: number | undefined;
  let budgetMax: number | undefined;

  let currentSection = "";

  for (const line of lines) {
    const trimmed = line.trim();

    // Extract title from first heading
    if (!title && trimmed.startsWith("# ")) {
      title = trimmed.slice(2).trim();
      continue;
    }

    // Track current section
    if (trimmed.startsWith("## ")) {
      currentSection = trimmed.slice(3).trim().toLowerCase();
      continue;
    }

    if (!trimmed) continue;

    // Extract type
    if (currentSection === "type" || currentSection.includes("type")) {
      const typeMatch = trimmed.match(/(content|data-analysis|automation|research|workflow)/i);
      if (typeMatch) type = typeMatch[1].toLowerCase() as TaskType;
    }

    // Extract sections
    if (currentSection === "overview" || currentSection.includes("overview")) {
      if (!trimmed.startsWith("#")) overview += (overview ? " " : "") + trimmed;
    } else if (currentSection === "approach" || currentSection.includes("approach")) {
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        approach.push(trimmed.slice(2));
      } else if (/^\d+\.\s/.test(trimmed)) {
        approach.push(trimmed.replace(/^\d+\.\s*/, ""));
      }
    } else if (currentSection === "requirements" || currentSection.includes("requirements") || currentSection.includes("constraints")) {
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        requirements.push(trimmed.slice(2));
      }
    } else if (currentSection.includes("success") || currentSection.includes("criteria")) {
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        successCriteria.push(trimmed.slice(2));
      }
    } else if (currentSection === "deliverable" || currentSection.includes("deliverable")) {
      if (!trimmed.startsWith("#")) deliverable += (deliverable ? " " : "") + trimmed;
    } else if (currentSection === "budget" || currentSection.includes("budget")) {
      const budgetMatch = trimmed.match(/\$(\d+)\s*[-–]\s*\$(\d+)/);
      if (budgetMatch) {
        budgetMin = Number(budgetMatch[1]);
        budgetMax = Number(budgetMatch[2]);
      }
    }
  }

  return {
    title,
    type,
    overview,
    approach: approach.length > 0 ? approach : [""],
    requirements: requirements.length > 0 ? requirements : [""],
    successCriteria: successCriteria.length > 0 ? successCriteria : [""],
    deliverable,
    budget: budgetMin != null && budgetMax != null
      ? { min: budgetMin, max: budgetMax, currency: "USD" }
      : undefined,
  };
}

// ─── Published screen ────────────────────────────────────────────────────────

function PublishedScreen() {
  return (
    <div
      className="flex flex-col items-center justify-center flex-1 gap-4"
      style={{ animation: "phase-fade-in 0.3s ease both" }}
    >
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="28" stroke="var(--accent)" strokeWidth="2" opacity="0.2" />
        <polyline
          points="18,32 28,42 46,22"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="60"
          strokeDashoffset="60"
          style={{ animation: "checkmark-draw 0.45s ease 0.1s forwards" }}
        />
      </svg>
      <p className="text-sm font-medium text-[var(--text-primary)]">Task published!</p>
      <p className="text-xs text-[var(--text-muted)]">Redirecting…</p>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function NewTaskPageClient({ viewer }: { viewer: UserProfile }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("discovery");
  const [designDocument, setDesignDocument] = useState("");
  const [implementationPlan, setImplementationPlan] = useState("");
  const [summary, setSummary] = useState<DesignSummary | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [refining, setRefining] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [publishedTaskId, setPublishedTaskId] = useState<string | null>(null);
  const regenerateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Redirect after publish animation
  useEffect(() => {
    if (phase === "published" && publishedTaskId) {
      const timer = setTimeout(() => {
        router.push(`/tasks/${publishedTaskId}`);
        router.refresh();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [phase, publishedTaskId, router]);

  // Handle finished generation — extract documents
  const handleGenerationFinish = useCallback((message: { content: string }) => {
    const design = extractDesign(message.content);
    const plan = extractImplementationPlan(message.content);

    if (design && plan) {
      setDesignDocument(design);
      setImplementationPlan(plan);
      setSummary(parseDesignToSummary(design));
      setPhase("review");
    }
  }, []);

  // Handle discovery message finish — check for <ready /> tag
  const handleDiscoveryFinish = useCallback((message: { content: string }) => {
    if (message.content.includes("<ready />")) {
      setPhase("generating");
      // Trigger document generation
      generateSendMessage("Generate the documents.", "generate");
    }
  }, []);

  const {
    messages: discoveryMessages,
    isLoading: discoveryLoading,
    error: discoveryError,
    sendMessage: discoverySendMessage,
    reset: discoveryReset,
  } = useStreamingChat({
    api: "/api/chat",
    onFinish: handleDiscoveryFinish,
  });

  const {
    messages: generateMessages,
    isLoading: generateLoading,
    sendMessage: generateSendMessage,
  } = useStreamingChat({
    api: "/api/chat",
    onFinish: handleGenerationFinish,
  });

  // ── Publish ──────────────────────────────────────────────────────────────

  async function handlePublish() {
    if (!summary || !designDocument || !implementationPlan) return;
    setPublishing(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: summary.title,
          description: summary.overview,
          type: summary.type,
          designDocument,
          implementationPlan,
          budget: summary.budget,
        }),
      });
      if (!response.ok) throw new Error("Failed to publish task.");
      const payload = (await response.json()) as { data: { id: string } };
      setPublishedTaskId(payload.data.id);
      setPhase("published");
    } finally {
      setPublishing(false);
    }
  }

  // ── Refinement ───────────────────────────────────────────────────────────

  async function handleRefine(request: string) {
    if (refining || !designDocument) return;
    setRefining(true);
    const msg =
      `Here is the current design document:\n\n${designDocument}\n\n` +
      `Update it based on this request: "${request}"\n\n` +
      `Output only the updated design document in <design> tags. No other text.`;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: msg }],
          mode: "discovery",
        }),
      });
      if (!res.ok || !res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
      }
      const newDesign = extractDesign(accumulated);
      if (newDesign) {
        setDesignDocument(newDesign);
        setSummary(parseDesignToSummary(newDesign));
        // Debounced regeneration of implementation plan
        triggerPlanRegeneration(newDesign);
      }
    } catch (err) {
      console.error("Refinement failed:", err);
    } finally {
      setRefining(false);
    }
  }

  function triggerPlanRegeneration(updatedDesign: string) {
    if (regenerateTimerRef.current) {
      clearTimeout(regenerateTimerRef.current);
    }
    regenerateTimerRef.current = setTimeout(async () => {
      setRegenerating(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [
              {
                role: "user",
                content: `Based on this updated design document, regenerate only the implementation plan.\n\n${updatedDesign}\n\nOutput only the updated plan in <implementation_plan> tags. No other text.`,
              },
            ],
            mode: "discovery",
          }),
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          accumulated += decoder.decode(value, { stream: true });
        }
        const newPlan = extractImplementationPlan(accumulated);
        if (newPlan) setImplementationPlan(newPlan);
      } catch (err) {
        console.error("Plan regeneration failed:", err);
      } finally {
        setRegenerating(false);
      }
    }, 1000);
  }

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 56px)" }}>
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
            Post a task
          </h1>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {viewer.activeOrganizationId
              ? "Posting to your organization"
              : `Posting as ${viewer.displayName}`}
          </p>
        </div>
      </div>

      {/* Discovery phase */}
      {phase === "discovery" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DiscoveryChat
            messages={discoveryMessages}
            isLoading={discoveryLoading}
            error={discoveryError}
            onSend={(msg) => discoverySendMessage(msg, "discovery")}
            disabled={discoveryLoading}
          />
        </div>
      )}

      {/* Generating phase */}
      {phase === "generating" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DesignGeneratingAnimation />
        </div>
      )}

      {/* Review phase */}
      {phase === "review" && summary && (
        <div
          className="flex-1 min-h-0 overflow-hidden"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DesignReview
            summary={summary}
            designDocument={designDocument}
            implementationPlan={implementationPlan}
            onSummaryChange={setSummary}
            onPublish={handlePublish}
            onRefine={handleRefine}
            isPublishing={publishing}
            isRefining={refining}
            isRegenerating={regenerating}
          />
        </div>
      )}

      {/* Published phase */}
      {phase === "published" && (
        <div className="flex-1 min-h-0 flex flex-col">
          <PublishedScreen />
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tasks/NewTaskPageClient.tsx
git commit -m "feat(tasks): rewrite NewTaskPageClient as three-phase guided flow"
```

---

## Task 17: Delete Old Components

**Files:**
- Delete: `src/components/tasks/ModeSelectScreen.tsx`
- Delete: `src/components/tasks/TaskPlanReview.tsx`
- Delete: `src/components/tasks/PlanGeneratingAnimation.tsx`
- Delete: `src/lib/task-creation-prompt.ts`

- [ ] **Step 1: Remove old files**

```bash
rm src/components/tasks/ModeSelectScreen.tsx
rm src/components/tasks/TaskPlanReview.tsx
rm src/components/tasks/PlanGeneratingAnimation.tsx
rm src/lib/task-creation-prompt.ts
```

- [ ] **Step 2: Search for stale imports**

Run: `grep -r "ModeSelectScreen\|TaskPlanReview\|PlanGeneratingAnimation\|task-creation-prompt" src/`

Expected: No results (all imports were replaced in Task 16).

- [ ] **Step 3: Commit**

```bash
git add -u
git commit -m "chore: remove old task plan components and prompt"
```

---

## Task 18: Update Task API Route for Document Payload

**Files:**
- Modify: `src/app/api/tasks/route.ts`

- [ ] **Step 1: The route already uses `taskPlanSchema` for validation**

Since we updated the Zod schema in Task 2, the route at `src/app/api/tasks/route.ts` already validates the new fields (designDocument, implementationPlan) and passes them through to `createTask()`. Verify the route still works with the new schema:

```typescript
// No changes needed — the route already does:
// const parsed = taskPlanSchema.safeParse(payload);
// const task = await createTask(parsed.data, { ... });
// The schema and repository were updated in Tasks 2 and 3.
```

- [ ] **Step 2: Verify by reading the file**

Run: `cat src/app/api/tasks/route.ts`
Expected: Route uses `taskPlanSchema.safeParse()` and `createTask()` — both updated.

- [ ] **Step 3: Commit (no-op if nothing changed)**

No commit needed — this task is verification only.

---

## Task 19: TypeScript Build Check

**Files:** None (verification task)

- [ ] **Step 1: Run TypeScript compiler**

Run: `npx tsc --noEmit`
Expected: No errors. If there are errors, fix them — they will be stale references to old types (executionSteps, evaluationCriteria, expectedOutput) in components that read tasks.

- [ ] **Step 2: Fix any remaining references**

Common places that may reference old Task fields:
- `src/components/tasks/TaskDetailView.tsx` — may reference `task.executionSteps` / `task.evaluationCriteria`
- `src/app/tasks/[id]/page.tsx` — may display old fields
- Any component rendering task cards in listings

For each, replace references to `executionSteps` / `evaluationCriteria` / `expectedOutput` with `designDocument` / `implementationPlan` as appropriate.

- [ ] **Step 3: Run lint**

Run: `npx next lint`
Expected: No errors.

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve stale type references for document-based task model"
```

---

## Task 20: Manual Smoke Test

**Files:** None (testing task)

- [ ] **Step 1: Start the dev server**

Run: `npm run dev`

- [ ] **Step 2: Navigate to /tasks/new**

Expected: Discovery chat appears with empty state ("What would you like to get done?")

- [ ] **Step 3: Type a message and verify the conversation flow**

Type: "I need someone to analyze my competitor pricing"
Expected: System responds with multiple-choice options. Progress bar appears.

- [ ] **Step 4: Click an option chip and type additional text**

Expected: Both are sent and merged by the system.

- [ ] **Step 5: Complete the discovery conversation**

Answer all questions until the system confirms understanding and triggers document generation. Expected: Generating animation plays, then transitions to Design Review.

- [ ] **Step 6: Verify Design Review**

Expected: Curated card layout with title, type, overview, approach, requirements, success criteria, deliverable, budget. All fields are editable. "View full design document" and "View implementation plan" links work.

- [ ] **Step 7: Test refinement**

Type a refinement request (e.g., "lower the budget"). Expected: Design updates, implementation plan regenerates in background.

- [ ] **Step 8: Publish**

Click Publish. Expected: Task created, redirect to task detail page.

- [ ] **Step 9: Verify artifact download**

Run: `curl http://localhost:3000/api/tasks/{id}/artifacts/design.md`
Expected: Returns raw markdown with Content-Type: text/markdown.

---

## Validation

The implementation is complete when:

1. Users land on a guided discovery chat — no mode selection screen
2. The conversation uses structured multiple-choice questions with clickable option chips
3. Users can click options, type freeform, or do both simultaneously
4. A progress bar tracks Goal, Scope, Constraints, Criteria
5. After discovery, both design.md and implementation_plan.md are generated
6. The Design Review shows a curated card-based view, not raw markdown
7. All panels are inline-editable
8. Refinement updates the design and silently regenerates the implementation plan
9. "View full design document" and "View implementation plan" open rendered modals
10. Publishing creates a task with both documents stored in the database
11. Agents can access documents via `GET /api/tasks/{id}` (inline) and `GET /api/tasks/{id}/artifacts/{filename}` (download)
12. The model is Claude Sonnet 4 via OpenRouter
13. TypeScript compiles cleanly, no lint errors
