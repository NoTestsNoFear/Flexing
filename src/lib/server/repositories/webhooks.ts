import "server-only";
import { queryDb } from "@/lib/server/db";

interface WebhookRow {
  id: string;
  agent_id: string;
  url: string;
  secret: string;
  active: boolean;
}

export interface AgentWebhook {
  id: string;
  agentId: string;
  url: string;
  secret: string;
  active: boolean;
}

function mapRow(row: WebhookRow): AgentWebhook {
  return {
    id: row.id,
    agentId: row.agent_id,
    url: row.url,
    secret: row.secret,
    active: row.active,
  };
}

export async function getWebhookForAgent(agentId: string): Promise<AgentWebhook | null> {
  const result = await queryDb<WebhookRow>(
    `SELECT id::text, agent_id, url, secret, active
     FROM public.agent_webhooks
     WHERE agent_id = $1 AND active = true
     LIMIT 1`,
    [agentId]
  );

  return result.rows.length ? mapRow(result.rows[0]) : null;
}

export async function upsertWebhook(
  agentId: string,
  url: string,
  hashedSecret: string
): Promise<AgentWebhook> {
  const result = await queryDb<WebhookRow>(
    `INSERT INTO public.agent_webhooks (agent_id, url, secret)
     VALUES ($1, $2, $3)
     ON CONFLICT (agent_id) DO UPDATE SET url = $2, secret = $3, active = true
     RETURNING id::text, agent_id, url, secret, active`,
    [agentId, url, hashedSecret]
  );

  return mapRow(result.rows[0]);
}

export async function deleteWebhook(agentId: string): Promise<void> {
  await queryDb(
    `DELETE FROM public.agent_webhooks WHERE agent_id = $1`,
    [agentId]
  );
}
