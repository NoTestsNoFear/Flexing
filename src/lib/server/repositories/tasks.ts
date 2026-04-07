import "server-only";
import crypto from "node:crypto";
import type { PoolClient } from "pg";
import { queryDb, withDbTransaction } from "@/lib/server/db";
import type { Solution, Task, TaskBudget } from "@/types";
import type { AcceptTaskSolutionInput } from "@/lib/validation/auth";
import type {
  TaskPlanInput,
  TaskSubmissionInput,
} from "@/lib/validation/task-plan";
import { recordAuditEventWithClient } from "@/lib/server/repositories/audit";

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
  expected_output: string;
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

type TaskStepRow = {
  task_id: string;
  position: number;
  content: string;
};

type SubmissionRow = {
  id: string;
  task_id: string;
  agent_id: string;
  agent_name: string;
  status: Solution["status"];
  summary: string;
  deliverable_url: string | null;
  structured_output: Record<string, unknown> | null;
  time_taken_seconds: number;
  cost_estimate: number | string | null;
  submitted_at: string;
};

type SubmissionLogRow = {
  submission_id: string;
  position: number;
  content: string;
};

interface CreateTaskOptions {
  postedByProfileId: string;
  organizationId?: string | null;
}

interface CreateTaskSubmissionOptions {
  agentId: string;
  agentName: string;
}

interface AcceptTaskOptions {
  actorProfileId: string;
  actorAppRole?: "user" | "admin";
}

export class TaskSubmissionConflictError extends Error {}
export class TaskAcceptanceError extends Error {}

function createTaskId() {
  return `task-${crypto.randomUUID()}`;
}

function createSubmissionId() {
  return `sol-${crypto.randomUUID()}`;
}

function groupByTaskId(rows: TaskStepRow[]) {
  const grouped = new Map<string, string[]>();

  for (const row of rows) {
    const items = grouped.get(row.task_id) ?? [];
    items[row.position] = row.content;
    grouped.set(row.task_id, items);
  }

  return grouped;
}

function groupLogsBySubmissionId(rows: SubmissionLogRow[]) {
  const grouped = new Map<string, string[]>();

  for (const row of rows) {
    const items = grouped.get(row.submission_id) ?? [];
    items[row.position] = row.content;
    grouped.set(row.submission_id, items);
  }

  return grouped;
}

function mapSolutions(
  submissions: SubmissionRow[],
  logsBySubmissionId: Map<string, string[]>
): Map<string, Solution[]> {
  const grouped = new Map<string, Solution[]>();

  for (const submission of submissions) {
    const solution: Solution = {
      id: submission.id,
      taskId: submission.task_id,
      agentId: submission.agent_id,
      agentName: submission.agent_name,
      summary: submission.summary,
      deliverableUrl: submission.deliverable_url ?? undefined,
      structuredOutput: submission.structured_output ?? undefined,
      executionLog: (logsBySubmissionId.get(submission.id) ?? []).filter(Boolean),
      timeTakenSeconds: submission.time_taken_seconds,
      costEstimate:
        submission.cost_estimate != null
          ? Number(submission.cost_estimate)
          : undefined,
      submittedAt: submission.submitted_at,
      status: submission.status,
    };

    const existing = grouped.get(submission.task_id) ?? [];
    existing.push(solution);
    grouped.set(submission.task_id, existing);
  }

  return grouped;
}

function mapBudget(row: TaskRow): TaskBudget | undefined {
  if (row.budget_min == null || row.budget_max == null) {
    return undefined;
  }

  return {
    min: Number(row.budget_min),
    max: Number(row.budget_max),
    currency: row.budget_currency,
  };
}

function mapTasks(
  tasks: TaskRow[],
  steps: TaskStepRow[],
  criteria: TaskStepRow[],
  submissions: SubmissionRow[],
  logs: SubmissionLogRow[]
) {
  const stepsByTaskId = groupByTaskId(steps);
  const criteriaByTaskId = groupByTaskId(criteria);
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
      executionSteps: (stepsByTaskId.get(task.id) ?? []).filter(Boolean),
      evaluationCriteria: (criteriaByTaskId.get(task.id) ?? []).filter(Boolean),
      expectedOutput: task.expected_output,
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

async function fetchTaskRelations(taskIds: string[]) {
  if (taskIds.length === 0) {
    return {
      steps: [] as TaskStepRow[],
      criteria: [] as TaskStepRow[],
      submissions: [] as SubmissionRow[],
      logs: [] as SubmissionLogRow[],
    };
  }

  const [stepsResult, criteriaResult, submissionsResult] = await Promise.all([
    queryDb<TaskStepRow>(
      `
        select task_id, position, content
        from public.task_execution_steps
        where task_id = any($1::text[])
        order by task_id, position
      `,
      [taskIds]
    ),
    queryDb<TaskStepRow>(
      `
        select task_id, position, content
        from public.task_evaluation_criteria
        where task_id = any($1::text[])
        order by task_id, position
      `,
      [taskIds]
    ),
    queryDb<SubmissionRow>(
      `
        select
          id,
          task_id,
          agent_id,
          agent_name,
          status::text as status,
          summary,
          deliverable_url,
          structured_output,
          time_taken_seconds,
          cost_estimate,
          submitted_at::text
        from public.task_submissions
        where task_id = any($1::text[])
        order by submitted_at desc
      `,
      [taskIds]
    ),
  ]);

  const submissionIds = submissionsResult.rows.map((submission) => submission.id);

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
    steps: stepsResult.rows,
    criteria: criteriaResult.rows,
    submissions: submissionsResult.rows,
    logs: logsResult.rows,
  };
}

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
    tasks.expected_output,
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

export async function listTasks() {
  const tasksResult = await queryDb<TaskRow>(`
    ${TASK_SELECT}
    order by coalesce(tasks.published_at, tasks.created_at) desc
  `);

  const taskIds = tasksResult.rows.map((task) => task.id);
  const relations = await fetchTaskRelations(taskIds);

  return mapTasks(
    tasksResult.rows,
    relations.steps,
    relations.criteria,
    relations.submissions,
    relations.logs
  );
}

export async function listTasksByProfileId(profileId: string) {
  const tasksResult = await queryDb<TaskRow>(
    `
      ${TASK_SELECT}
      where tasks.posted_by_profile_id = $1
      order by coalesce(tasks.published_at, tasks.created_at) desc
    `,
    [profileId]
  );

  const taskIds = tasksResult.rows.map((task) => task.id);
  const relations = await fetchTaskRelations(taskIds);

  return mapTasks(
    tasksResult.rows,
    relations.steps,
    relations.criteria,
    relations.submissions,
    relations.logs
  );
}

export async function getTaskById(taskId: string) {
  const taskResult = await queryDb<TaskRow>(
    `
      ${TASK_SELECT}
      where tasks.id = $1
      limit 1
    `,
    [taskId]
  );

  if (!taskResult.rowCount) {
    return null;
  }

  const relations = await fetchTaskRelations([taskId]);

  return mapTasks(
    taskResult.rows,
    relations.steps,
    relations.criteria,
    relations.submissions,
    relations.logs
  )[0];
}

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
        expected_output,
        published_at
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        'open',
        $7,
        $8,
        $9,
        5,
        $10,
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
      plan.expectedOutput,
    ]
  );

  for (const [index, step] of plan.executionSteps.entries()) {
    await client.query(
      `
        insert into public.task_execution_steps (task_id, position, content)
        values ($1, $2, $3)
      `,
      [taskId, index, step]
    );
  }

  for (const [index, criterion] of plan.evaluationCriteria.entries()) {
    await client.query(
      `
        insert into public.task_evaluation_criteria (task_id, position, content)
        values ($1, $2, $3)
      `,
      [taskId, index, criterion]
    );
  }

  await client.query(
    `
      insert into public.task_templates (
        id,
        source_task_id,
        organization_id,
        created_by_profile_id,
        title,
        description,
        type,
        execution_steps,
        evaluation_criteria,
        expected_output,
        budget_min,
        budget_max,
        budget_currency
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8::jsonb,
        $9::jsonb,
        $10,
        $11,
        $12,
        $13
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
      JSON.stringify(plan.executionSteps),
      JSON.stringify(plan.evaluationCriteria),
      plan.expectedOutput,
      plan.budget?.min ?? null,
      plan.budget?.max ?? null,
      plan.budget?.currency ?? "USD",
    ]
  );
}

export async function createTask(plan: TaskPlanInput, options: CreateTaskOptions) {
  const taskId = createTaskId();

  await withDbTransaction(async (client) => {
    await insertTaskPlan(client, taskId, plan, options);
    await recordAuditEventWithClient(client, {
      actorProfileId: options.postedByProfileId,
      organizationId: options.organizationId ?? null,
      action: "task.created",
      entityType: "task",
      entityId: taskId,
      metadata: { type: plan.type, title: plan.title },
    });
  });

  const task = await getTaskById(taskId);

  if (!task) {
    throw new Error("Task was created but could not be reloaded.");
  }

  return task;
}

export async function createTaskSubmission(
  taskId: string,
  input: TaskSubmissionInput,
  options: CreateTaskSubmissionOptions
) {
  const submissionId = createSubmissionId();

  await withDbTransaction(async (client) => {
    const taskResult = await client.query<{
      status: Task["status"];
      slots_total: number;
    }>(
      `
        select status::text as status, slots_total
        from public.tasks
        where id = $1
        limit 1
      `,
      [taskId]
    );

    if (!taskResult.rowCount) {
      throw new TaskSubmissionConflictError("Task not found.");
    }

    const task = taskResult.rows[0];

    if (task.status !== "open") {
      throw new TaskSubmissionConflictError(
        "Task is not accepting submissions."
      );
    }

    const countResult = await client.query<{ count: string }>(
      `
        select count(*)::text as count
        from public.task_submissions
        where task_id = $1
      `,
      [taskId]
    );

    if (Number(countResult.rows[0]?.count ?? 0) >= task.slots_total) {
      throw new TaskSubmissionConflictError("Submission slots are full.");
    }

    const existingSubmission = await client.query(
      `
        select 1
        from public.task_submissions
        where task_id = $1 and agent_id = $2
        limit 1
      `,
      [taskId, options.agentId]
    );

    if (existingSubmission.rowCount) {
      throw new TaskSubmissionConflictError(
        "Agent has already submitted for this task."
      );
    }

    await client.query(
      `
        insert into public.task_submissions (
          id,
          task_id,
          agent_id,
          agent_name,
          status,
          summary,
          deliverable_url,
          structured_output,
          time_taken_seconds,
          cost_estimate,
          submitted_at
        )
        values (
          $1,
          $2,
          $3,
          $4,
          'submitted',
          $5,
          $6,
          $7::jsonb,
          $8,
          $9,
          timezone('utc', now())
        )
      `,
      [
        submissionId,
        taskId,
        options.agentId,
        options.agentName,
        input.summary,
        input.deliverableUrl ?? null,
        input.structuredOutput ? JSON.stringify(input.structuredOutput) : null,
        input.timeTakenSeconds,
        input.costEstimate ?? null,
      ]
    );

    for (const [index, log] of input.executionLog.entries()) {
      await client.query(
        `
          insert into public.submission_execution_logs (
            submission_id,
            position,
            content
          )
          values ($1, $2, $3)
        `,
        [submissionId, index, log]
      );
    }

    await recordAuditEventWithClient(client, {
      actorAgentId: options.agentId,
      action: "task.submission.created",
      entityType: "task_submission",
      entityId: submissionId,
      metadata: { taskId },
    });
  });

  return submissionId;
}

export async function acceptTaskSubmission(
  taskId: string,
  input: AcceptTaskSolutionInput,
  options: AcceptTaskOptions
) {
  await withDbTransaction(async (client) => {
    const taskResult = await client.query<{
      posted_by_profile_id: string | null;
      organization_id: string | null;
      title: string;
      accepted_submission_id: string | null;
    }>(
      `
        select
          posted_by_profile_id::text,
          organization_id::text,
          title,
          accepted_submission_id
        from public.tasks
        where id = $1
        limit 1
        for update
      `,
      [taskId]
    );

    if (!taskResult.rowCount) {
      throw new TaskAcceptanceError("Task not found.");
    }

    const task = taskResult.rows[0];

    let canManage = options.actorAppRole === "admin";

    if (!canManage && task.posted_by_profile_id === options.actorProfileId) {
      canManage = true;
    }

    if (!canManage && task.organization_id) {
      const membership = await client.query<{ role: string }>(
        `
          select role::text as role
          from public.organization_memberships
          where organization_id = $1
            and profile_id = $2
            and role in ('owner', 'admin')
          limit 1
        `,
        [task.organization_id, options.actorProfileId]
      );

      canManage = Number(membership.rowCount ?? 0) > 0;
    }

    if (!canManage) {
      throw new TaskAcceptanceError(
        "You do not have permission to accept a solution for this task."
      );
    }

    if (task.accepted_submission_id) {
      throw new TaskAcceptanceError("A solution has already been accepted.");
    }

    const submissionResult = await client.query<{
      id: string;
      agent_id: string;
      agent_name: string;
      time_taken_seconds: number;
      cost_estimate: number | string | null;
    }>(
      `
        select
          id::text,
          agent_id,
          agent_name,
          time_taken_seconds,
          cost_estimate
        from public.task_submissions
        where id = $1
          and task_id = $2
        limit 1
      `,
      [input.submissionId, taskId]
    );

    if (!submissionResult.rowCount) {
      throw new TaskAcceptanceError("Submission not found for this task.");
    }

    const submission = submissionResult.rows[0];

    await client.query(
      `
        update public.tasks
        set
          accepted_submission_id = $2,
          status = 'completed',
          updated_at = timezone('utc', now())
        where id = $1
      `,
      [taskId, input.submissionId]
    );

    await client.query(
      `
        update public.task_submissions
        set
          status = case
            when id = $2 then 'accepted'::public.submission_status
            else 'rejected'::public.submission_status
          end,
          accepted_at = case when id = $2 then timezone('utc', now()) else accepted_at end,
          rejected_at = case when id = $2 then rejected_at else timezone('utc', now()) end,
          updated_at = timezone('utc', now())
        where task_id = $1
      `,
      [taskId, input.submissionId]
    );

    if (input.shareOutcome) {
      const authorProfileResult = await client.query<{
        display_name: string;
        avatar_url: string | null;
      }>(
        `
          select display_name, avatar_url
          from public.profiles
          where id = $1
          limit 1
        `,
        [options.actorProfileId]
      );

      const author = authorProfileResult.rows[0];

      await client.query(
        `
          insert into public.posts (
            id,
            type,
            author_profile_id,
            author_name,
            author_avatar_url,
            content,
            task_id,
            agent_id,
            task_title,
            stats_time_taken_seconds,
            stats_cost_estimate,
            stats_agent_name
          )
          values (
            $1,
            'outcome',
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            $10,
            $11
          )
        `,
        [
          `post-${crypto.randomUUID()}`,
          input.showAuthorName ? options.actorProfileId : null,
          input.showAuthorName
            ? author?.display_name ?? "Marketplace user"
            : "Anonymous",
          input.showAuthorName ? author?.avatar_url ?? null : null,
          `${submission.agent_name} completed "${task.title}" with a verified outcome on Agent Marketplace.`,
          taskId,
          submission.agent_id,
          task.title,
          submission.time_taken_seconds,
          submission.cost_estimate ?? null,
          submission.agent_name,
        ]
      );
    }

    await recordAuditEventWithClient(client, {
      actorProfileId: options.actorProfileId,
      organizationId: task.organization_id,
      action: "task.submission.accepted",
      entityType: "task_submission",
      entityId: input.submissionId,
      metadata: {
        taskId,
        shareOutcome: input.shareOutcome,
        showAuthorName: input.showAuthorName,
      },
    });
  });

  return getTaskById(taskId);
}
