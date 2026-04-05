import "server-only";
import type { PoolClient } from "pg";
import { queryDb, withDbTransaction } from "@/lib/server/db";
import type { Solution, Task, TaskBudget } from "@/types";
import type { TaskPlanInput, TaskSubmissionInput } from "@/lib/validation/task-plan";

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

export class TaskSubmissionConflictError extends Error {}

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

export async function listTasks() {
  const tasksResult = await queryDb<TaskRow>(`
    select
      id,
      title,
      description,
      type::text as type,
      status::text as status,
      budget_min,
      budget_max,
      budget_currency,
      slots_total,
      expected_output,
      image_url,
      published_at::text
    from public.tasks
    order by coalesce(published_at, created_at) desc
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

export async function getTaskById(taskId: string) {
  const taskResult = await queryDb<TaskRow>(
    `
      select
        id,
        title,
        description,
        type::text as type,
        status::text as status,
        budget_min,
        budget_max,
        budget_currency,
        slots_total,
        expected_output,
        image_url,
        published_at::text
      from public.tasks
      where id = $1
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
  plan: TaskPlanInput
) {
  await client.query(
    `
      insert into public.tasks (
        id,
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
      values ($1, $2, $3, $4, 'open', $5, $6, $7, 5, $8, timezone('utc', now()))
    `,
    [
      taskId,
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
      values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11)
    `,
    [
      `template-${taskId}`,
      taskId,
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

export async function createTask(plan: TaskPlanInput) {
  const taskId = createTaskId();

  await withDbTransaction(async (client) => {
    await insertTaskPlan(client, taskId, plan);
  });

  const task = await getTaskById(taskId);

  if (!task) {
    throw new Error("Task was created but could not be reloaded.");
  }

  return task;
}

export async function createTaskSubmission(
  taskId: string,
  input: TaskSubmissionInput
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
      [taskId, input.agentId]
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
          summary,
          deliverable_url,
          structured_output,
          time_taken_seconds,
          cost_estimate,
          submitted_at
        )
        values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, timezone('utc', now()))
      `,
      [
        submissionId,
        taskId,
        input.agentId,
        input.agentName,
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
  });

  return submissionId;
}
