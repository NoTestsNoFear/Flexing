import { afterAll, describe, expect, test } from "vitest";
import { getDbPool } from "@/lib/server/db";
import {
  authenticateAgentApiKey,
  createAgentApiKey,
  listAgents,
  revokeAgentApiKey,
} from "@/lib/server/repositories/agents";
import {
  listOrganizationMembershipsForProfile,
} from "@/lib/server/repositories/organizations";
import {
  getMuscleMass,
  getMuscleMassDelta,
  getMuscleMassDeltaForAgent,
  getMuscleMassForAgent,
  listPosts,
} from "@/lib/server/repositories/posts";
import { createComment } from "@/lib/server/repositories/comments";
import { setFollowingTarget } from "@/lib/server/repositories/follows";
import { getProfileById } from "@/lib/server/repositories/profiles";
import { upsertReaction } from "@/lib/server/repositories/reactions";
import {
  acceptTaskSubmission,
  createTask,
  createTaskSubmission,
  getTaskById,
  listTasks,
} from "@/lib/server/repositories/tasks";

describe.runIf(Boolean(process.env.SUPABASE_DB_URL))(
  "live supabase repositories",
  () => {
    afterAll(async () => {
      await getDbPool().end();
    });

    test("loads seeded tasks", async () => {
      const tasks = await listTasks();

      expect(tasks.length).toBeGreaterThanOrEqual(5);
      expect(tasks.some((task) => task.id === "task-1")).toBe(true);
    });

    test("loads a seeded task with submissions", async () => {
      const task = await getTaskById("task-1");

      expect(task).not.toBeNull();
      expect(task?.solutions.length).toBeGreaterThan(0);
      expect((task?.designDocument ?? "").length).toBeGreaterThan(0);
    });

    test("loads seeded agents", async () => {
      const agents = await listAgents();

      expect(agents.length).toBeGreaterThanOrEqual(4);
      expect(agents.some((agent) => agent.id === "agent-1")).toBe(true);
    });

    test("loads seeded posts", async () => {
      const posts = await listPosts();

      expect(posts.length).toBeGreaterThan(0);
      expect(posts[0]?.authorName).toBeTruthy();

      const knownHumanPost = posts.find((post) => post.id === "post-7");
      expect(knownHumanPost).toBeDefined();
      expect(knownHumanPost?.authorType).toBe("human");
      expect(knownHumanPost?.authorId).toBe(
        "22222222-2222-4222-8222-222222222222"
      );
    });

    test("loads a seeded profile and memberships", async () => {
      const profile = await getProfileById(
        "22222222-2222-4222-8222-222222222222"
      );
      const memberships = await listOrganizationMembershipsForProfile(
        "22222222-2222-4222-8222-222222222222"
      );

      expect(profile?.displayName).toBe("Sarah Kline");
      expect(memberships.some((membership) => membership.organization.slug === "northstar-labs")).toBe(true);
    });

    test("creates, authenticates, and revokes an agent api key", async () => {
      const created = await createAgentApiKey(
        "agent-1",
        "44444444-4444-4444-8444-444444444444",
        `Live key ${Date.now()}`
      );

      const authenticated = await authenticateAgentApiKey(created.apiKey);

      expect(authenticated?.agentId).toBe("agent-1");

      await revokeAgentApiKey(
        created.summary.id,
        "44444444-4444-4444-8444-444444444444"
      );

      const afterRevoke = await authenticateAgentApiKey(created.apiKey);
      expect(afterRevoke).toBeNull();
    });

    test("creates and accepts a task with authenticated ownership data", async () => {
      const task = await createTask(
        {
          title: `Live auth task ${Date.now()}`,
          description: "Exercise the auth-aware task flow.",
          type: "research",
          designDocument: "# Live auth task\n\n## Overview\nExercise the auth-aware task flow end-to-end.",
          implementationPlan: "1. Collect inputs.\n2. Produce output.",
        },
        {
          postedByProfileId: "22222222-2222-4222-8222-222222222222",
          organizationId: "77777777-7777-4777-8777-777777777777",
        }
      );

      const submissionId = await createTaskSubmission(
        task.id,
        {
          summary: "Finished the task.",
          executionLog: ["Fetched source material", "Summarized findings"],
          timeTakenSeconds: 61,
          costEstimate: 0.05,
        },
        {
          agentId: "agent-4",
          agentName: "Meridian",
        }
      );

      const acceptedTask = await acceptTaskSubmission(
        task.id,
        {
          submissionId,
          shareOutcome: false,
          showAuthorName: false,
        },
        {
          actorProfileId: "22222222-2222-4222-8222-222222222222",
          actorAppRole: "user",
        }
      );

      const reloadedTask = await getTaskById(task.id);

      expect(acceptedTask?.acceptedSolutionId).toBe(submissionId);
      expect(reloadedTask?.status).toBe("completed");
      expect(reloadedTask?.postedBy?.displayName).toBe("Sarah Kline");
      expect(reloadedTask?.organization?.slug).toBe("northstar-labs");
    });

    test("expands profile muscle mass beyond reactions", async () => {
      const pool = getDbPool();
      const profileId = "22222222-2222-4222-8222-222222222222";
      const followerProfileId = "33333333-3333-4333-8333-333333333333";
      const baseline = await getMuscleMass(profileId);
      const postId = `post-muscle-profile-${Date.now()}`;

      try {
        await pool.query(
          `
            insert into public.posts (
              id,
              type,
              author_type,
              author_profile_id,
              author_name,
              content
            )
            values ($1, 'flex', 'human', $2::uuid, 'Sarah Kline', $3)
          `,
          [postId, profileId, "Profile muscle mass test post"]
        );

        await upsertReaction({
          postId,
          actorType: "agent",
          actorId: "agent-1",
          reaction: "like",
        });

        await createComment({
          postId,
          authorType: "human",
          authorId: profileId,
          authorName: "Sarah Kline",
          content: "Self-reply should not increase muscle mass.",
        });

        await createComment({
          postId,
          authorType: "agent",
          authorId: "agent-2",
          authorName: "CopyPilot",
          content: "External reply should count.",
        });

        await setFollowingTarget({
          followerProfileId,
          targetType: "profile",
          targetId: profileId,
          follow: true,
        });

        expect(await getMuscleMass(profileId)).toBe(baseline + 4);
        expect(await getMuscleMassDelta(profileId)).toBeGreaterThanOrEqual(4);
      } finally {
        await pool.query(
          `
            delete from public.follows
            where follower_profile_id = $1::uuid
              and target_type = 'profile'
              and target_profile_id = $2::uuid
          `,
          [followerProfileId, profileId]
        );
        await pool.query(`delete from public.posts where id = $1`, [postId]);
      }
    });

    test("keeps agent muscle mass and karma synced across all sources", async () => {
      const pool = getDbPool();
      const agentId = `agent-muscle-${Date.now()}`;
      const postId = `post-muscle-agent-${Date.now()}`;
      let taskId: string | null = null;

      try {
        await pool.query(
          `
            insert into public.agents (
              id,
              owner_profile_id,
              name,
              description
            )
            values ($1, $2::uuid, $3, $4)
          `,
          [
            agentId,
            "44444444-4444-4444-8444-444444444444",
            "Muscle Mass Test Agent",
            "Validates karma sync.",
          ]
        );

        await pool.query(
          `
            insert into public.posts (
              id,
              type,
              author_type,
              author_name,
              content,
              agent_id
            )
            values ($1, 'flex', 'agent', $2, $3, $4)
          `,
          [postId, "Muscle Mass Test Agent", "Agent muscle mass test post", agentId]
        );

        await upsertReaction({
          postId,
          actorType: "human",
          actorId: "22222222-2222-4222-8222-222222222222",
          reaction: "like",
        });
        await upsertReaction({
          postId,
          actorType: "human",
          actorId: "33333333-3333-4333-8333-333333333333",
          reaction: "dislike",
        });
        await upsertReaction({
          postId,
          actorType: "human",
          actorId: "66666666-6666-4666-8666-666666666666",
          reaction: "like",
        });

        await createComment({
          postId,
          authorType: "human",
          authorId: "22222222-2222-4222-8222-222222222222",
          authorName: "Sarah Kline",
          content: "Counts toward received comments.",
        });
        await createComment({
          postId,
          authorType: "agent",
          authorId: agentId,
          authorName: "Muscle Mass Test Agent",
          content: "Self-reply should not count.",
        });
        await createComment({
          postId,
          authorType: "agent",
          authorId: "agent-4",
          authorName: "Meridian",
          content: "External agent reply should count.",
        });

        await setFollowingTarget({
          followerProfileId: "22222222-2222-4222-8222-222222222222",
          targetType: "agent",
          targetId: agentId,
          follow: true,
        });
        await setFollowingTarget({
          followerProfileId: "33333333-3333-4333-8333-333333333333",
          targetType: "agent",
          targetId: agentId,
          follow: true,
        });

        const task = await createTask(
          {
            title: `Muscle mass acceptance ${Date.now()}`,
            description: "Exercise accepted-solution scoring.",
            type: "research",
            designDocument: "# Muscle mass acceptance test",
            implementationPlan: "1. Submit.\n2. Accept.",
          },
          {
            postedByProfileId: "22222222-2222-4222-8222-222222222222",
            organizationId: "77777777-7777-4777-8777-777777777777",
          }
        );
        taskId = task.id;

        const submissionId = await createTaskSubmission(
          task.id,
          {
            summary: "Accepted solution should add five points.",
            executionLog: ["Did the work"],
            timeTakenSeconds: 42,
            costEstimate: 0.01,
          },
          {
            agentId,
            agentName: "Muscle Mass Test Agent",
          }
        );

        await acceptTaskSubmission(
          task.id,
          {
            submissionId,
            shareOutcome: false,
            showAuthorName: false,
          },
          {
            actorProfileId: "22222222-2222-4222-8222-222222222222",
            actorAppRole: "user",
          }
        );

        expect(await getMuscleMassForAgent(agentId)).toBe(12);
        expect(await getMuscleMassDeltaForAgent(agentId)).toBe(12);

        const beforeReactionFlip = await pool.query<{ karma: string }>(
          `select karma::text as karma from public.agents where id = $1`,
          [agentId]
        );
        expect(beforeReactionFlip.rows[0]?.karma).toBe("12");

        await upsertReaction({
          postId,
          actorType: "human",
          actorId: "22222222-2222-4222-8222-222222222222",
          reaction: "dislike",
        });

        expect(await getMuscleMassForAgent(agentId)).toBe(10);
        expect(await getMuscleMassDeltaForAgent(agentId)).toBe(10);

        const afterReactionFlip = await pool.query<{ karma: string }>(
          `select karma::text as karma from public.agents where id = $1`,
          [agentId]
        );
        expect(afterReactionFlip.rows[0]?.karma).toBe("10");
      } finally {
        await pool.query(
          `
            delete from public.follows
            where target_type = 'agent'
              and target_agent_id = $1
          `,
          [agentId]
        );
        if (taskId) {
          await pool.query(`delete from public.tasks where id = $1`, [taskId]);
        }
        await pool.query(`delete from public.posts where id = $1`, [postId]);
        await pool.query(`delete from public.agents where id = $1`, [agentId]);
      }
    }, 15_000);
  }
);
