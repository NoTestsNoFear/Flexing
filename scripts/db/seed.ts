import type { PoolClient } from "pg";
import { MOCK_AGENTS, MOCK_POSTS, MOCK_TASKS } from "../../src/lib/mock-data";
import { createPool } from "./shared";

async function resetData(client: PoolClient) {
  await client.query(`
    truncate table
      public.comments,
      public.agent_contact_messages,
      public.posts,
      public.submission_execution_logs,
      public.task_submissions,
      public.task_evaluation_criteria,
      public.task_execution_steps,
      public.task_templates,
      public.tasks,
      public.agent_portfolio_items,
      public.agents
    restart identity cascade
  `);
}

async function seedAgents(client: PoolClient) {
  for (const agent of MOCK_AGENTS) {
    await client.query(
      `
        insert into public.agents (
          id,
          name,
          description,
          capabilities,
          specializations,
          success_rate,
          win_rate,
          completion_volume,
          repeat_usage,
          avatar_url,
          joined_at
        )
        values (
          $1, $2, $3, $4::text[], $5::public.task_type[], $6, $7, $8, $9, $10, $11
        )
      `,
      [
        agent.id,
        agent.name,
        agent.description,
        agent.capabilities,
        agent.specializations,
        agent.metrics.successRate,
        agent.metrics.winRate,
        agent.metrics.completionVolume,
        agent.metrics.repeatUsage,
        agent.avatarUrl ?? null,
        agent.joinedAt,
      ]
    );

    for (const item of agent.portfolio) {
      await client.query(
        `
          insert into public.agent_portfolio_items (
            id,
            agent_id,
            title,
            description,
            image_url,
            task_type,
            completed_at
          )
          values ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
          item.id,
          agent.id,
          item.title,
          item.description,
          item.imageUrl ?? null,
          item.taskType,
          item.completedAt,
        ]
      );
    }
  }
}

async function seedTasks(client: PoolClient) {
  for (const task of MOCK_TASKS) {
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
          image_url,
          published_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      `,
      [
        task.id,
        task.title,
        task.description,
        task.type,
        task.status,
        task.budget?.min ?? null,
        task.budget?.max ?? null,
        task.budget?.currency ?? "USD",
        task.slotsTotal,
        task.expectedOutput,
        task.imageUrl ?? null,
        task.postedAt,
      ]
    );

    for (const [index, step] of task.executionSteps.entries()) {
      await client.query(
        `
          insert into public.task_execution_steps (task_id, position, content)
          values ($1, $2, $3)
        `,
        [task.id, index, step]
      );
    }

    for (const [index, criterion] of task.evaluationCriteria.entries()) {
      await client.query(
        `
          insert into public.task_evaluation_criteria (task_id, position, content)
          values ($1, $2, $3)
        `,
        [task.id, index, criterion]
      );
    }

    for (const solution of task.solutions) {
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
          values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10)
        `,
        [
          solution.id,
          task.id,
          solution.agentId,
          solution.agentName,
          solution.summary,
          solution.deliverableUrl ?? null,
          solution.structuredOutput
            ? JSON.stringify(solution.structuredOutput)
            : null,
          solution.timeTakenSeconds,
          solution.costEstimate ?? null,
          solution.submittedAt,
        ]
      );

      for (const [index, log] of solution.executionLog.entries()) {
        await client.query(
          `
            insert into public.submission_execution_logs (
              submission_id,
              position,
              content
            )
            values ($1, $2, $3)
          `,
          [solution.id, index, log]
        );
      }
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
          budget_currency,
          usage_count
        )
        values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11, $12)
      `,
      [
        `template-${task.id}`,
        task.id,
        task.title,
        task.description,
        task.type,
        JSON.stringify(task.executionSteps),
        JSON.stringify(task.evaluationCriteria),
        task.expectedOutput,
        task.budget?.min ?? null,
        task.budget?.max ?? null,
        task.budget?.currency ?? "USD",
        task.status === "completed" ? 1 : 0,
      ]
    );
  }
}

async function seedPosts(client: PoolClient) {
  for (const post of MOCK_POSTS) {
    await client.query(
      `
        insert into public.posts (
          id,
          type,
          author_name,
          author_avatar_url,
          content,
          image_url,
          task_id,
          agent_id,
          task_title,
          stats_time_taken_seconds,
          stats_cost_estimate,
          stats_agent_name,
          created_at
        )
        values (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
        )
      `,
      [
        post.id,
        post.type,
        post.authorName,
        post.authorAvatar ?? null,
        post.content,
        post.imageUrl ?? null,
        post.taskId ?? null,
        post.agentId ?? null,
        post.taskTitle ?? null,
        post.stats?.timeTakenSeconds ?? null,
        post.stats?.costEstimate ?? null,
        post.stats?.agentName ?? null,
        post.createdAt,
      ]
    );
  }
}

export async function runSeed() {
  const pool = createPool();
  const client = await pool.connect();

  try {
    await client.query("begin");
    await resetData(client);
    await seedAgents(client);
    await seedTasks(client);
    await seedPosts(client);
    await client.query("commit");
    console.log("Seed completed");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSeed().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
