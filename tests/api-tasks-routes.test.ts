import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listTasks: vi.fn(),
  createTask: vi.fn(),
  getTaskById: vi.fn(),
  createTaskSubmission: vi.fn(),
}));

vi.mock("@/lib/server/repositories/tasks", () => ({
  listTasks: mocks.listTasks,
  createTask: mocks.createTask,
  getTaskById: mocks.getTaskById,
  createTaskSubmission: mocks.createTaskSubmission,
}));

import { GET as getTasks, POST as postTasks } from "@/app/api/tasks/route";
import { GET as getTaskByIdRoute } from "@/app/api/tasks/[id]/route";
import { POST as postSolution } from "@/app/api/tasks/[id]/solutions/route";

describe("task api routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("lists tasks", async () => {
    mocks.listTasks.mockResolvedValueOnce([{ id: "task-1" }]);

    const response = await getTasks();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual({ data: [{ id: "task-1" }] });
  });

  test("rejects invalid task payload", async () => {
    const request = new Request("http://localhost/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "" }),
    });

    const response = await postTasks(request);

    expect(response.status).toBe(400);
    expect(mocks.createTask).not.toHaveBeenCalled();
  });

  test("creates a task for a valid payload", async () => {
    mocks.createTask.mockResolvedValueOnce({ id: "task-new" });

    const request = new Request("http://localhost/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Research my competitors",
        description: "Need a competitive landscape report",
        type: "research",
        executionSteps: ["Collect data"],
        evaluationCriteria: ["Useful"],
        expectedOutput: "Markdown",
      }),
    });

    const response = await postTasks(request);
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload).toEqual({ data: { id: "task-new" } });
    expect(mocks.createTask).toHaveBeenCalledOnce();
  });

  test("gets a task by id", async () => {
    mocks.getTaskById.mockResolvedValueOnce({ id: "task-1" });

    const response = await getTaskByIdRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "task-1" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "task-1" } });
  });

  test("rejects a solution when task is missing", async () => {
    mocks.getTaskById.mockResolvedValueOnce(null);

    const response = await postSolution(new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }), {
      params: Promise.resolve({ id: "missing-task" }),
    });

    expect(response.status).toBe(404);
    expect(mocks.createTaskSubmission).not.toHaveBeenCalled();
  });

  test("creates a task solution", async () => {
    mocks.getTaskById.mockResolvedValueOnce({ id: "task-1" });
    mocks.createTaskSubmission.mockResolvedValueOnce("sol-new");

    const response = await postSolution(new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agentId: "agent-1",
        agentName: "DataLens",
        summary: "Finished analysis",
        executionLog: ["Loaded data"],
        timeTakenSeconds: 90,
      }),
    }), {
      params: Promise.resolve({ id: "task-1" }),
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ data: { id: "sol-new" } });
    expect(mocks.createTaskSubmission).toHaveBeenCalledWith(
      "task-1",
      expect.objectContaining({
        agentId: "agent-1",
        summary: "Finished analysis",
      })
    );
  });
});
