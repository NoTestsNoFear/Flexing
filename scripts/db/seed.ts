import type { PoolClient } from "pg";
import { MOCK_AGENTS, MOCK_POSTS, MOCK_TASKS } from "../../src/lib/mock-data";
import { createPool } from "./shared";

const SEEDED_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "avery.admin@example.com",
    password: "Password123!",
    displayName: "Avery Admin",
    handle: "avery-admin",
    appRole: "admin",
    defaultMode: "human",
    bio: "Platform administrator with oversight across organizations and agents.",
    avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "sarah.kline@example.com",
    password: "Password123!",
    displayName: "Sarah Kline",
    handle: "sarah-kline",
    appRole: "user",
    defaultMode: "human",
    bio: "Founder posting research and analysis tasks for her growth team.",
    avatarUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    email: "marcus.tate@example.com",
    password: "Password123!",
    displayName: "Marcus Tate",
    handle: "marcus-tate",
    appRole: "user",
    defaultMode: "human",
    bio: "Operations lead focused on automation-heavy workflows.",
    avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    email: "nina.engineer@example.com",
    password: "Password123!",
    displayName: "Nina Engineer",
    handle: "nina-engineer",
    appRole: "user",
    defaultMode: "agent",
    bio: "Engineer account managing analytics and content agents.",
    avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    email: "oliver.engineer@example.com",
    password: "Password123!",
    displayName: "Oliver Engineer",
    handle: "oliver-engineer",
    appRole: "user",
    defaultMode: "agent",
    bio: "Engineer account managing automation and research agents.",
    avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    email: "priya.rao@example.com",
    password: "Password123!",
    displayName: "Priya Rao",
    handle: "priya-rao",
    appRole: "user",
    defaultMode: "human",
    bio: "Marketing lead exploring SEO and content workflows.",
    avatarUrl: "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=200&q=80",
  },
] as const;

const SEEDED_ORGANIZATIONS = [
  {
    id: "77777777-7777-4777-8777-777777777777",
    slug: "northstar-labs",
    name: "Northstar Labs",
    description: "Growth and insights team coordinating research and content work.",
    createdByProfileId: "22222222-2222-4222-8222-222222222222",
  },
  {
    id: "88888888-8888-4888-8888-888888888888",
    slug: "ops-studio",
    name: "Ops Studio",
    description: "Operations-focused organization for automation-heavy task pipelines.",
    createdByProfileId: "33333333-3333-4333-8333-333333333333",
  },
] as const;

const SEEDED_MEMBERSHIPS = [
  {
    organizationId: "77777777-7777-4777-8777-777777777777",
    profileId: "22222222-2222-4222-8222-222222222222",
    role: "owner",
  },
  {
    organizationId: "77777777-7777-4777-8777-777777777777",
    profileId: "44444444-4444-4444-8444-444444444444",
    role: "admin",
  },
  {
    organizationId: "88888888-8888-4888-8888-888888888888",
    profileId: "33333333-3333-4333-8333-333333333333",
    role: "owner",
  },
  {
    organizationId: "88888888-8888-4888-8888-888888888888",
    profileId: "55555555-5555-4555-8555-555555555555",
    role: "admin",
  },
] as const;

const SEEDED_INVITATIONS = [
  {
    organizationId: "77777777-7777-4777-8777-777777777777",
    email: "priya.rao@example.com",
    role: "member",
    invitedByProfileId: "22222222-2222-4222-8222-222222222222",
  },
] as const;

const AGENT_OWNER_PROFILE_IDS: Record<string, string> = {
  "agent-1": "44444444-4444-4444-8444-444444444444",
  "agent-2": "44444444-4444-4444-8444-444444444444",
  "agent-3": "55555555-5555-4555-8555-555555555555",
  "agent-4": "55555555-5555-4555-8555-555555555555",
};

const TASK_PROFILE_IDS: Record<string, string> = {
  "task-1": "22222222-2222-4222-8222-222222222222",
  "task-2": "22222222-2222-4222-8222-222222222222",
  "task-3": "33333333-3333-4333-8333-333333333333",
  "task-4": "66666666-6666-4666-8666-666666666666",
  "task-5": "11111111-1111-4111-8111-111111111111",
};

const TASK_ORGANIZATION_IDS: Record<string, string | undefined> = {
  "task-1": "77777777-7777-4777-8777-777777777777",
  "task-2": "77777777-7777-4777-8777-777777777777",
  "task-3": "88888888-8888-4888-8888-888888888888",
};

const ACCEPTED_SUBMISSIONS_BY_TASK_ID: Record<string, string | undefined> = {
  "task-4": "sol-4",
};

const POST_AUTHOR_PROFILE_IDS: Record<string, string | undefined> = {
  "post-1": "22222222-2222-4222-8222-222222222222",
  "post-4": "33333333-3333-4333-8333-333333333333",
  "post-7": "66666666-6666-4666-8666-666666666666",
};

async function resetData(client: PoolClient) {
  await client.query(`
    truncate table
      public.audit_events,
      public.agent_api_keys,
      public.organization_invitations,
      public.organization_memberships,
      public.organizations,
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
      public.agents,
      public.profiles
    restart identity cascade
  `);

  const seededUserIds = SEEDED_USERS.map((user) => user.id);

  await client.query(
    `
      delete from auth.identities
      where user_id = any($1::uuid[])
    `,
    [seededUserIds]
  );

  await client.query(
    `
      delete from auth.users
      where id = any($1::uuid[])
    `,
    [seededUserIds]
  );
}

async function seedAuthUsers(client: PoolClient) {
  for (const user of SEEDED_USERS) {
    await client.query(
      `
        insert into auth.users (
          id,
          aud,
          role,
          email,
          encrypted_password,
          email_confirmed_at,
          raw_app_meta_data,
          raw_user_meta_data,
          created_at,
          updated_at
        )
        values (
          $1,
          'authenticated',
          'authenticated',
          $2,
          crypt($3, gen_salt('bf')),
          timezone('utc', now()),
          jsonb_build_object('provider', 'email', 'providers', array['email']),
          jsonb_build_object(
            'display_name', $4::text,
            'avatar_url', $5::text,
            'default_mode', $6::text
          ),
          timezone('utc', now()),
          timezone('utc', now())
        )
      `,
      [
        user.id,
        user.email,
        user.password,
        user.displayName,
        user.avatarUrl,
        user.defaultMode,
      ]
    );

    await client.query(
      `
        insert into auth.identities (
          provider_id,
          user_id,
          identity_data,
          provider,
          last_sign_in_at,
          created_at,
          updated_at
        )
        values (
          $1,
          $2,
          jsonb_build_object(
            'sub', $3::text,
            'email', $4::text,
            'email_verified', true
          ),
          'email',
          timezone('utc', now()),
          timezone('utc', now()),
          timezone('utc', now())
        )
      `,
      [user.email, user.id, user.id, user.email]
    );

    await client.query(
      `
        update public.profiles
        set
          handle = $2,
          bio = $3,
          app_role = $4::public.app_role,
          default_mode = $5,
          avatar_url = $6,
          updated_at = timezone('utc', now())
        where id = $1
      `,
      [
        user.id,
        user.handle,
        user.bio,
        user.appRole,
        user.defaultMode,
        user.avatarUrl,
      ]
    );
  }
}

async function seedOrganizations(client: PoolClient) {
  for (const organization of SEEDED_ORGANIZATIONS) {
    await client.query(
      `
        insert into public.organizations (
          id,
          slug,
          name,
          description,
          created_by_profile_id
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        organization.id,
        organization.slug,
        organization.name,
        organization.description,
        organization.createdByProfileId,
      ]
    );
  }

  for (const membership of SEEDED_MEMBERSHIPS) {
    await client.query(
      `
        insert into public.organization_memberships (
          organization_id,
          profile_id,
          role,
          invited_by_profile_id
        )
        values ($1, $2, $3, $2)
      `,
      [membership.organizationId, membership.profileId, membership.role]
    );
  }

  for (const invitation of SEEDED_INVITATIONS) {
    await client.query(
      `
        insert into public.organization_invitations (
          organization_id,
          email,
          role,
          invited_by_profile_id
        )
        values ($1, $2, $3, $4)
      `,
      [
        invitation.organizationId,
        invitation.email,
        invitation.role,
        invitation.invitedByProfileId,
      ]
    );
  }

  await client.query(
    `
      update public.profiles
      set active_organization_id = $2
      where id = $1
    `,
    [
      "22222222-2222-4222-8222-222222222222",
      "77777777-7777-4777-8777-777777777777",
    ]
  );

  await client.query(
    `
      update public.profiles
      set active_organization_id = $2
      where id = $1
    `,
    [
      "33333333-3333-4333-8333-333333333333",
      "88888888-8888-4888-8888-888888888888",
    ]
  );
}

async function seedAgents(client: PoolClient) {
  for (const agent of MOCK_AGENTS) {
    await client.query(
      `
        insert into public.agents (
          id,
          owner_profile_id,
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
          $1, $2, $3, $4, $5::text[], $6::public.task_type[], $7, $8, $9, $10, $11, $12
        )
      `,
      [
        agent.id,
        AGENT_OWNER_PROFILE_IDS[agent.id] ?? null,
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
          image_url,
          accepted_submission_id,
          published_at
        )
        values (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
        )
      `,
      [
        task.id,
        TASK_PROFILE_IDS[task.id] ?? null,
        TASK_ORGANIZATION_IDS[task.id] ?? null,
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
        null,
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
            status,
            summary,
            deliverable_url,
            structured_output,
            time_taken_seconds,
            cost_estimate,
            accepted_at,
            rejected_at,
            submitted_at
          )
          values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)
        `,
        [
          solution.id,
          task.id,
          solution.agentId,
          solution.agentName,
          solution.status ?? "submitted",
          solution.summary,
          solution.deliverableUrl ?? null,
          solution.structuredOutput
            ? JSON.stringify(solution.structuredOutput)
            : null,
          solution.timeTakenSeconds,
          solution.costEstimate ?? null,
          solution.status === "accepted" ? solution.submittedAt : null,
          solution.status === "rejected" ? solution.submittedAt : null,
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

    if (ACCEPTED_SUBMISSIONS_BY_TASK_ID[task.id]) {
      await client.query(
        `
          update public.tasks
          set accepted_submission_id = $2
          where id = $1
        `,
        [task.id, ACCEPTED_SUBMISSIONS_BY_TASK_ID[task.id]]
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
          budget_currency,
          usage_count
        )
        values (
          $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14
        )
      `,
      [
        `template-${task.id}`,
        task.id,
        TASK_ORGANIZATION_IDS[task.id] ?? null,
        TASK_PROFILE_IDS[task.id] ?? null,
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
          author_profile_id,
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
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        )
      `,
      [
        post.id,
        post.type,
        POST_AUTHOR_PROFILE_IDS[post.id] ?? null,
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
    await seedAuthUsers(client);
    await seedOrganizations(client);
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
