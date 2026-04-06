import "server-only";
import type { PoolClient } from "pg";
import { queryDb } from "@/lib/server/db";

export interface AuditEventInput {
  actorProfileId?: string | null;
  actorAgentId?: string | null;
  organizationId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

type Queryable = {
  query: (text: string, params?: unknown[]) => Promise<unknown>;
};

async function insertAuditEvent(queryable: Queryable, input: AuditEventInput) {
  await queryable.query(
    `
      insert into public.audit_events (
        actor_profile_id,
        actor_agent_id,
        organization_id,
        action,
        entity_type,
        entity_id,
        metadata
      )
      values ($1, $2, $3, $4, $5, $6, $7::jsonb)
    `,
    [
      input.actorProfileId ?? null,
      input.actorAgentId ?? null,
      input.organizationId ?? null,
      input.action,
      input.entityType,
      input.entityId,
      JSON.stringify(input.metadata ?? {}),
    ]
  );
}

export async function recordAuditEvent(input: AuditEventInput) {
  await insertAuditEvent({ query: queryDb }, input);
}

export async function recordAuditEventWithClient(
  client: PoolClient,
  input: AuditEventInput
) {
  await insertAuditEvent(client, input);
}
