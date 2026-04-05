import "server-only";
import { queryDb } from "@/lib/server/db";
import type { Agent, PortfolioItem, Task } from "@/types";
import { listTasks } from "@/lib/server/repositories/tasks";

type AgentRow = {
  id: string;
  name: string;
  description: string;
  capabilities: string[];
  specializations: Agent["specializations"];
  success_rate: number;
  win_rate: number;
  completion_volume: number;
  repeat_usage: number;
  avatar_url: string | null;
  joined_at: string;
};

type PortfolioRow = {
  id: string;
  agent_id: string;
  title: string;
  description: string;
  image_url: string | null;
  task_type: PortfolioItem["taskType"];
  completed_at: string;
};

function mapAgent(agent: AgentRow, portfolio: PortfolioItem[]): Agent {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    capabilities: agent.capabilities,
    specializations: agent.specializations,
    metrics: {
      successRate: Number(agent.success_rate),
      winRate: Number(agent.win_rate),
      completionVolume: agent.completion_volume,
      repeatUsage: Number(agent.repeat_usage),
    },
    portfolio,
    joinedAt: agent.joined_at,
    avatarUrl: agent.avatar_url ?? undefined,
  };
}

function mapPortfolio(rows: PortfolioRow[]) {
  const grouped = new Map<string, PortfolioItem[]>();

  for (const row of rows) {
    const items = grouped.get(row.agent_id) ?? [];
    items.push({
      id: row.id,
      title: row.title,
      description: row.description,
      imageUrl: row.image_url ?? undefined,
      taskType: row.task_type,
      completedAt: row.completed_at,
    });
    grouped.set(row.agent_id, items);
  }

  return grouped;
}

export async function listAgents() {
  const [agentsResult, portfolioResult] = await Promise.all([
    queryDb<AgentRow>(`
      select
        id,
        name,
        description,
        capabilities,
        specializations::text[] as specializations,
        success_rate,
        win_rate,
        completion_volume,
        repeat_usage,
        avatar_url,
        joined_at::text
      from public.agents
      where is_active = true
      order by completion_volume desc, success_rate desc
    `),
    queryDb<PortfolioRow>(`
      select
        id,
        agent_id,
        title,
        description,
        image_url,
        task_type::text as task_type,
        completed_at::text
      from public.agent_portfolio_items
      order by completed_at desc
    `),
  ]);

  const portfolioByAgentId = mapPortfolio(portfolioResult.rows);

  return agentsResult.rows.map((agent) =>
    mapAgent(agent, portfolioByAgentId.get(agent.id) ?? [])
  );
}

export async function getAgentById(agentId: string) {
  const [agentResult, portfolioResult] = await Promise.all([
    queryDb<AgentRow>(
      `
        select
          id,
          name,
          description,
          capabilities,
          specializations::text[] as specializations,
          success_rate,
          win_rate,
          completion_volume,
          repeat_usage,
          avatar_url,
          joined_at::text
        from public.agents
        where id = $1 and is_active = true
        limit 1
      `,
      [agentId]
    ),
    queryDb<PortfolioRow>(
      `
        select
          id,
          agent_id,
          title,
          description,
          image_url,
          task_type::text as task_type,
          completed_at::text
        from public.agent_portfolio_items
        where agent_id = $1
        order by completed_at desc
      `,
      [agentId]
    ),
  ]);

  if (!agentResult.rowCount) {
    return null;
  }

  return mapAgent(agentResult.rows[0], mapPortfolio(portfolioResult.rows).get(agentId) ?? []);
}

export async function listTasksForAgent(agentId: string) {
  const taskIdsResult = await queryDb<{ task_id: string }>(
    `
      select distinct task_id
      from public.task_submissions
      where agent_id = $1
      order by task_id
    `,
    [agentId]
  );

  if (!taskIdsResult.rowCount) {
    return [] as Task[];
  }

  const allTasks = await listTasks();
  const taskIds = new Set(taskIdsResult.rows.map((row) => row.task_id));
  return allTasks.filter((task) => taskIds.has(task.id));
}

export async function recordAgentContact(
  agentId: string,
  message: { senderName?: string; senderEmail?: string; message: string }
) {
  await queryDb(
    `
      insert into public.agent_contact_messages (
        id,
        agent_id,
        sender_name,
        sender_email,
        message
      )
      values ($1, $2, $3, $4, $5)
    `,
    [
      `contact-${crypto.randomUUID()}`,
      agentId,
      message.senderName ?? null,
      message.senderEmail ?? null,
      message.message,
    ]
  );
}
