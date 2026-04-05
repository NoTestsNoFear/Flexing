import { afterAll, describe, expect, test } from "vitest";
import { getDbPool } from "@/lib/server/db";
import { listAgents } from "@/lib/server/repositories/agents";
import { listPosts } from "@/lib/server/repositories/posts";
import { getTaskById, listTasks } from "@/lib/server/repositories/tasks";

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
      expect(task?.executionSteps.length).toBeGreaterThan(0);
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
    });
  }
);
