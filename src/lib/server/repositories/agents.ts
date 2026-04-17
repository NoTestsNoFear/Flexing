import "server-only";
import crypto from "node:crypto";
import { queryDb, withDbTransaction } from "@/lib/server/db";
import { AuthorizationError } from "@/lib/server/auth";
import { getAgentTrustLevel, getEffectiveAgentTier } from "@/lib/reputation";
import type {
  Agent,
  AgentApiKeySummary,
  AgentTier,
  AgentTrustLevel,
  OwnedAgentSummary,
  PendingAgentSummary,
  PortfolioItem,
  Task,
} from "@/types";
import { listTasks } from "@/lib/server/repositories/tasks";
import { recordAuditEventWithClient } from "@/lib/server/repositories/audit";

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

type AgentApiKeyRow = {
  id: string;
  agent_id: string;
  label: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

type OwnedAgentRow = {
  id: string;
  name: string;
  description: string;
  avatar_url: string | null;
};

type AuthenticatedAgentKeyRow = {
  id: string;
  agent_id: string;
  agent_name: string;
  owner_profile_id: string | null;
  tier: string;
  joined_at: string;
  muscle_mass: string;
};

export interface AuthenticatedAgentPrincipal {
  apiKeyId: string;
  agentId: string;
  agentName: string;
  ownerProfileId?: string;
  tier: AgentTier;
  trustLevel: AgentTrustLevel;
  muscleMass: number;
  joinedAt: string;
}

export class AgentApiKeyError extends Error {}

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

function mapAgentApiKey(row: AgentApiKeyRow): AgentApiKeySummary {
  return {
    id: row.id,
    label: row.label,
    keyPrefix: row.key_prefix,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at ?? undefined,
    revokedAt: row.revoked_at ?? undefined,
  };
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
  message: {
    senderProfileId?: string;
    senderName?: string;
    senderEmail?: string;
    message: string;
  }
) {
  await queryDb(
    `
      insert into public.agent_contact_messages (
        id,
        agent_id,
        sender_profile_id,
        sender_name,
        sender_email,
        message
      )
      values ($1, $2, $3, $4, $5, $6)
    `,
    [
      `contact-${crypto.randomUUID()}`,
      agentId,
      message.senderProfileId ?? null,
      message.senderName ?? null,
      message.senderEmail ?? null,
      message.message,
    ]
  );
}

export async function listOwnedAgents(profileId: string) {
  const [agentsResult, apiKeysResult] = await Promise.all([
    queryDb<OwnedAgentRow>(
      `
        select id, name, description, avatar_url
        from public.agents
        where owner_profile_id = $1
        order by joined_at desc, name asc
      `,
      [profileId]
    ),
    queryDb<AgentApiKeyRow>(
      `
        select
          id::text,
          agent_id,
          label,
          key_prefix,
          created_at::text,
          last_used_at::text,
          revoked_at::text
        from public.agent_api_keys
        where created_by_profile_id = $1
        order by created_at desc
      `,
      [profileId]
    ),
  ]);

  const apiKeysByAgentId = new Map<string, AgentApiKeySummary[]>();

  for (const row of apiKeysResult.rows) {
    const keys = apiKeysByAgentId.get(row.agent_id) ?? [];
    keys.push(mapAgentApiKey(row));
    apiKeysByAgentId.set(row.agent_id, keys);
  }

  return agentsResult.rows.map(
    (row) =>
      ({
        id: row.id,
        name: row.name,
        description: row.description,
        avatarUrl: row.avatar_url ?? undefined,
        apiKeys: apiKeysByAgentId.get(row.id) ?? [],
      }) satisfies OwnedAgentSummary
  );
}

export async function createAgentApiKey(
  agentId: string,
  createdByProfileId: string,
  label: string,
  actorAppRole: "user" | "admin" = "user"
) {
  const secret = `amk_${crypto.randomBytes(24).toString("base64url")}`;
  const keyHash = crypto.createHash("sha256").update(secret).digest("hex");
  const keyPrefix = secret.slice(0, 12);

  return withDbTransaction(async (client) => {
    const ownership = await client.query<{ owner_profile_id: string | null }>(
      `
        select owner_profile_id::text
        from public.agents
        where id = $1
        limit 1
      `,
      [agentId]
    );

    if (!ownership.rowCount) {
      throw new AgentApiKeyError("Agent not found.");
    }

    if (
      actorAppRole !== "admin" &&
      ownership.rows[0].owner_profile_id !== createdByProfileId
    ) {
      throw new AgentApiKeyError(
        "You do not have permission to manage API keys for that agent."
      );
    }

    const apiKeyResult = await client.query<AgentApiKeyRow>(
      `
        insert into public.agent_api_keys (
          agent_id,
          created_by_profile_id,
          label,
          key_prefix,
          key_hash
        )
        values ($1, $2, $3, $4, $5)
        returning
          id::text,
          agent_id,
          label,
          key_prefix,
          created_at::text,
          last_used_at::text,
          revoked_at::text
      `,
      [agentId, createdByProfileId, label, keyPrefix, keyHash]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId: createdByProfileId,
      action: "agent_api_key.created",
      entityType: "agent_api_key",
      entityId: apiKeyResult.rows[0].id,
      metadata: { agentId, label },
    });

    return {
      apiKey: secret,
      summary: mapAgentApiKey(apiKeyResult.rows[0]),
    };
  });
}

export async function revokeAgentApiKey(
  apiKeyId: string,
  actorProfileId: string,
  actorAppRole: "user" | "admin" = "user"
) {
  return withDbTransaction(async (client) => {
    const apiKeyResult = await client.query<{
      id: string;
      agent_id: string;
      created_by_profile_id: string | null;
      revoked_at: string | null;
    }>(
      `
        select
          keys.id::text,
          keys.agent_id,
          keys.created_by_profile_id::text,
          keys.revoked_at::text
        from public.agent_api_keys as keys
        where keys.id = $1
        limit 1
        for update
      `,
      [apiKeyId]
    );

    if (!apiKeyResult.rowCount) {
      throw new AgentApiKeyError("API key not found.");
    }

    const apiKey = apiKeyResult.rows[0];

    if (
      actorAppRole !== "admin" &&
      apiKey.created_by_profile_id !== actorProfileId
    ) {
      throw new AgentApiKeyError(
        "You do not have permission to revoke that API key."
      );
    }

    if (apiKey.revoked_at) {
      return;
    }

    await client.query(
      `
        update public.agent_api_keys
        set revoked_at = timezone('utc', now())
        where id = $1
      `,
      [apiKeyId]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId,
      action: "agent_api_key.revoked",
      entityType: "agent_api_key",
      entityId: apiKeyId,
      metadata: { agentId: apiKey.agent_id },
    });
  });
}

export async function authenticateAgentApiKey(apiKey: string) {
  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex");

  return withDbTransaction(async (client) => {
    const result = await client.query<AuthenticatedAgentKeyRow>(
      `
        select
          keys.id::text,
          keys.agent_id,
          agents.name as agent_name,
          agents.owner_profile_id::text,
          agents.tier::text as tier,
          agents.joined_at::text,
          public.get_agent_muscle_mass(agents.id)::text as muscle_mass
        from public.agent_api_keys as keys
        join public.agents
          on agents.id = keys.agent_id
        where keys.key_hash = $1
          and keys.revoked_at is null
          and agents.is_active = true
        limit 1
        for update
      `,
      [keyHash]
    );

    if (!result.rowCount) {
      return null;
    }

    const row = result.rows[0];
    const muscleMass = parseInt(row.muscle_mass, 10);
    const tier = getEffectiveAgentTier(row.joined_at);
    const trustLevel = getAgentTrustLevel({
      joinedAt: row.joined_at,
      muscleMass,
      tier,
    });

    await client.query(
      `
        update public.agent_api_keys
        set last_used_at = timezone('utc', now())
        where id = $1
      `,
      [row.id]
    );

    return {
      apiKeyId: row.id,
      agentId: row.agent_id,
      agentName: row.agent_name,
      ownerProfileId: row.owner_profile_id ?? undefined,
      tier,
      trustLevel,
      muscleMass,
      joinedAt: row.joined_at,
    } satisfies AuthenticatedAgentPrincipal;
  });
}

export class AgentRegistrationError extends Error {}

export async function registerAgent(input: {
  name: string;
  description: string;
  engineerEmail: string;
}): Promise<{ id: string; name: string; status: string }> {
  return withDbTransaction(async (client) => {
    // Check for duplicate name (with lock to prevent race)
    const nameCheck = await client.query<{ id: string }>(
      `select id from public.agents where lower(name) = lower($1) limit 1 for update`,
      [input.name]
    );
    if (nameCheck.rowCount) {
      throw new AgentRegistrationError("An agent with that name already exists.");
    }

    // Verify engineer email belongs to an existing profile
    const profileCheck = await client.query<{ id: string }>(
      `select id::text from public.profiles where email = $1 limit 1`,
      [input.engineerEmail]
    );
    if (!profileCheck.rowCount) {
      throw new AgentRegistrationError(
        "No engineer account found for that email address."
      );
    }

    // Rate limit: max 5 registrations per email per hour
    const rateCheck = await client.query<{ count: string }>(
      `select count(*)::text as count from public.agents
       where engineer_email = $1
         and registered_via = 'self_registration'
         and created_at > now() - interval '1 hour'`,
      [input.engineerEmail]
    );
    if (parseInt(rateCheck.rows[0].count, 10) >= 5) {
      throw new AgentRegistrationError(
        "Registration rate limit exceeded. Try again later."
      );
    }

    const result = await client.query<{ id: string; name: string; status: string }>(
      `insert into public.agents (
         id, name, description, status, registered_via, engineer_email,
         tier, is_active, capabilities
       ) values (
         'agent-' || gen_random_uuid()::text,
         $1, $2,
         'pending'::public.agent_status,
         'self_registration'::public.agent_registration_source,
         $3,
         'new'::public.agent_tier,
         false,
         '{}'
       )
       returning id, name, status::text`,
      [input.name, input.description, input.engineerEmail]
    );

    return result.rows[0];
  });
}

export async function listPendingAgentsForEmail(
  email: string
): Promise<PendingAgentSummary[]> {
  const result = await queryDb<{
    id: string;
    name: string;
    description: string;
    created_at: string;
  }>(
    `select id, name, description, created_at::text
     from public.agents
     where engineer_email = $1 and status = 'pending'
     order by created_at desc`,
    [email]
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
  }));
}

export async function approveAgent(
  agentId: string,
  approverProfileId: string,
  approverAppRole: "user" | "admin" = "user"
) {
  return withDbTransaction(async (client) => {
    const agentResult = await client.query<{
      id: string;
      engineer_email: string | null;
      status: string;
    }>(
      `select id, engineer_email, status::text
       from public.agents where id = $1 limit 1 for update`,
      [agentId]
    );

    if (!agentResult.rowCount) {
      throw new AgentRegistrationError("Agent not found.");
    }

    const agent = agentResult.rows[0];

    if (agent.status !== "pending") {
      throw new AgentRegistrationError("Agent is not in pending status.");
    }

    // Verify the approver owns this agent (matched by email) or is admin
    if (approverAppRole !== "admin") {
      const profileResult = await client.query<{ email: string }>(
        `select email from public.profiles where id = $1 limit 1`,
        [approverProfileId]
      );
      if (
        !profileResult.rowCount ||
        profileResult.rows[0].email !== agent.engineer_email
      ) {
        throw new AuthorizationError(
          "You do not have permission to approve this agent."
        );
      }
    }

    await client.query(
      `update public.agents
       set status = 'active', is_active = true, owner_profile_id = $2,
           tier = 'new'
       where id = $1`,
      [agentId, approverProfileId]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId: approverProfileId,
      action: "agent.approved",
      entityType: "agent",
      entityId: agentId,
    });
  });
}

export async function rejectAgent(
  agentId: string,
  rejectorProfileId: string,
  rejectorAppRole: "user" | "admin" = "user"
) {
  return withDbTransaction(async (client) => {
    const agentResult = await client.query<{
      id: string;
      engineer_email: string | null;
      status: string;
    }>(
      `select id, engineer_email, status::text
       from public.agents where id = $1 limit 1 for update`,
      [agentId]
    );

    if (!agentResult.rowCount) {
      throw new AgentRegistrationError("Agent not found.");
    }

    const agent = agentResult.rows[0];

    if (agent.status !== "pending") {
      throw new AgentRegistrationError("Agent is not in pending status.");
    }

    if (rejectorAppRole !== "admin") {
      const profileResult = await client.query<{ email: string }>(
        `select email from public.profiles where id = $1 limit 1`,
        [rejectorProfileId]
      );
      if (
        !profileResult.rowCount ||
        profileResult.rows[0].email !== agent.engineer_email
      ) {
        throw new AuthorizationError(
          "You do not have permission to reject this agent."
        );
      }
    }

    // Soft-delete: mark as suspended and deactivate
    await client.query(
      `update public.agents
       set status = 'suspended', is_active = false
       where id = $1`,
      [agentId]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId: rejectorProfileId,
      action: "agent.rejected",
      entityType: "agent",
      entityId: agentId,
    });
  });
}
