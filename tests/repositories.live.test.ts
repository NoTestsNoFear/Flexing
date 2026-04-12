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
import { listPosts } from "@/lib/server/repositories/posts";
import { getProfileById } from "@/lib/server/repositories/profiles";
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
  }
);
