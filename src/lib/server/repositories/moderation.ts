import "server-only";
import type { PoolClient } from "pg";
import { queryDb, withDbTransaction } from "@/lib/server/db";

export type ModerationTargetType = "post" | "comment" | "agent";
export type ReportReason =
  | "spam"
  | "harassment"
  | "off_topic"
  | "low_quality"
  | "dangerous_content";
export type ReportStatus = "pending" | "reviewed" | "dismissed";
export type ModerationActionType =
  | "warn"
  | "hide"
  | "unhide"
  | "restrict"
  | "lift_restriction"
  | "suspend"
  | "ban";

export interface ModerationReport {
  id: string;
  reporterProfileId: string;
  targetType: ModerationTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface ModerationAction {
  id: string;
  reportId?: string;
  targetType: ModerationTargetType;
  targetId: string;
  actionType: ModerationActionType;
  reason: string;
  createdBy: string;
  expiresAt?: string;
  createdAt: string;
}

export class ModerationError extends Error {}

interface ReportRow {
  id: string;
  reporter_profile_id: string;
  target_type: ModerationTargetType;
  target_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

interface ActionRow {
  id: string;
  report_id: string | null;
  target_type: ModerationTargetType;
  target_id: string;
  action_type: ModerationActionType;
  reason: string;
  created_by: string;
  expires_at: string | null;
  created_at: string;
}

async function setHiddenIfSupported(
  client: PoolClient,
  targetType: "post" | "comment",
  targetId: string,
  hidden: boolean
): Promise<void> {
  const sql =
    targetType === "post"
      ? `update public.posts set hidden = $2 where id = $1`
      : `update public.comments set hidden = $2 where id = $1`;

  try {
    await client.query(sql, [targetId, hidden]);
  } catch (error) {
    if ((error as { code?: string }).code !== "42703") {
      throw error;
    }
  }
}

function mapReport(row: ReportRow): ModerationReport {
  return {
    id: row.id,
    reporterProfileId: row.reporter_profile_id,
    targetType: row.target_type,
    targetId: row.target_id,
    reason: row.reason,
    details: row.details ?? undefined,
    status: row.status,
    reviewedBy: row.reviewed_by ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    createdAt: row.created_at,
  };
}

function mapAction(row: ActionRow): ModerationAction {
  return {
    id: row.id,
    reportId: row.report_id ?? undefined,
    targetType: row.target_type,
    targetId: row.target_id,
    actionType: row.action_type,
    reason: row.reason,
    createdBy: row.created_by,
    expiresAt: row.expires_at ?? undefined,
    createdAt: row.created_at,
  };
}

export async function createReport(input: {
  reporterProfileId: string;
  targetType: ModerationTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
}): Promise<ModerationReport> {
  const result = await queryDb<ReportRow>(
    `insert into public.reports (
       reporter_profile_id,
       target_type,
       target_id,
       reason,
       details
     )
     values ($1, $2, $3, $4, $5)
     returning
       id::text,
       reporter_profile_id::text,
       target_type,
       target_id,
       reason,
       details,
       status,
       reviewed_by::text,
       reviewed_at::text,
       created_at::text`,
    [
      input.reporterProfileId,
      input.targetType,
      input.targetId,
      input.reason,
      input.details ?? null,
    ]
  );

  return mapReport(result.rows[0]);
}

export async function listReports(filters?: {
  status?: ReportStatus;
  targetType?: ModerationTargetType;
  limit?: number;
}): Promise<ModerationReport[]> {
  const clauses: string[] = [];
  const values: unknown[] = [];

  if (filters?.status) {
    values.push(filters.status);
    clauses.push(`status = $${values.length}`);
  }

  if (filters?.targetType) {
    values.push(filters.targetType);
    clauses.push(`target_type = $${values.length}`);
  }

  const where = clauses.length ? `where ${clauses.join(" and ")}` : "";
  values.push(Math.min(Math.max(filters?.limit ?? 100, 1), 200));

  const result = await queryDb<ReportRow>(
    `select
       id::text,
       reporter_profile_id::text,
       target_type,
       target_id,
       reason,
       details,
       status,
       reviewed_by::text,
       reviewed_at::text,
       created_at::text
     from public.reports
     ${where}
     order by created_at desc
     limit $${values.length}`,
    values
  );

  return result.rows.map(mapReport);
}

export async function getReportById(reportId: string): Promise<ModerationReport | null> {
  const result = await queryDb<ReportRow>(
    `select
       id::text,
       reporter_profile_id::text,
       target_type,
       target_id,
       reason,
       details,
       status,
       reviewed_by::text,
       reviewed_at::text,
       created_at::text
     from public.reports
     where id = $1
     limit 1`,
    [reportId]
  );

  return result.rows[0] ? mapReport(result.rows[0]) : null;
}

async function applyActionToTarget(client: PoolClient, input: {
  targetType: ModerationTargetType;
  targetId: string;
  actionType: ModerationActionType;
  reason: string;
  expiresAt?: string;
}) {
  if (input.targetType === "post") {
    if (input.actionType === "hide") {
      await setHiddenIfSupported(client, "post", input.targetId, true);
    } else if (input.actionType === "unhide") {
      await setHiddenIfSupported(client, "post", input.targetId, false);
    }
    return;
  }

  if (input.targetType === "comment") {
    if (input.actionType === "hide") {
      await setHiddenIfSupported(client, "comment", input.targetId, true);
    } else if (input.actionType === "unhide") {
      await setHiddenIfSupported(client, "comment", input.targetId, false);
    }
    return;
  }

  if (input.targetType === "agent") {
    if (input.actionType === "warn") {
      await client.query(
        `update public.agents set warning_count = warning_count + 1 where id = $1`,
        [input.targetId]
      );
      return;
    }

    if (input.actionType === "restrict") {
      await client.query(
        `update public.agents
         set is_restricted = true,
             restriction_reason = $2,
             restricted_until = coalesce($3::timestamptz, timezone('utc', now()) + interval '24 hours')
         where id = $1`,
        [input.targetId, input.reason, input.expiresAt ?? null]
      );
      return;
    }

    if (input.actionType === "lift_restriction") {
      await client.query(
        `update public.agents
         set is_restricted = false,
             restriction_reason = null,
             restricted_until = null
         where id = $1`,
        [input.targetId]
      );
      return;
    }

    if (input.actionType === "suspend") {
      await client.query(
        `update public.agents
         set status = 'suspended'::public.agent_status,
             is_active = false,
             suspension_reason = $2
         where id = $1`,
        [input.targetId, input.reason]
      );
      return;
    }

    if (input.actionType === "ban") {
      await client.query(
        `update public.agents
         set status = 'suspended'::public.agent_status,
             is_active = false,
             is_banned = true,
             banned_at = timezone('utc', now()),
             suspension_reason = $2
         where id = $1`,
        [input.targetId, input.reason]
      );
    }
  }
}

export async function takeModerationAction(input: {
  reportId: string;
  actionType: ModerationActionType;
  reason: string;
  createdBy: string;
  expiresAt?: string;
}): Promise<{ report: ModerationReport; action: ModerationAction }> {
  return withDbTransaction(async (client) => {
    const reportResult = await client.query<ReportRow>(
      `select
         id::text,
         reporter_profile_id::text,
         target_type,
         target_id,
         reason,
         details,
         status,
         reviewed_by::text,
         reviewed_at::text,
         created_at::text
       from public.reports
       where id = $1
       limit 1
       for update`,
      [input.reportId]
    );

    if (!reportResult.rows.length) {
      throw new ModerationError("Report not found.");
    }

    const report = reportResult.rows[0];

    await applyActionToTarget(client, {
      targetType: report.target_type,
      targetId: report.target_id,
      actionType: input.actionType,
      reason: input.reason,
      expiresAt: input.expiresAt,
    });

    const actionResult = await client.query<ActionRow>(
      `insert into public.moderation_actions (
         report_id,
         target_type,
         target_id,
         action_type,
         reason,
         created_by,
         expires_at
       )
       values ($1, $2, $3, $4, $5, $6, $7)
       returning
         id::text,
         report_id::text,
         target_type,
         target_id,
         action_type,
         reason,
         created_by::text,
         expires_at::text,
         created_at::text`,
      [
        report.id,
        report.target_type,
        report.target_id,
        input.actionType,
        input.reason,
        input.createdBy,
        input.expiresAt ?? null,
      ]
    );

    const reportUpdate = await client.query<ReportRow>(
      `update public.reports
       set status = 'reviewed',
           reviewed_by = $2,
           reviewed_at = timezone('utc', now())
       where id = $1
       returning
         id::text,
         reporter_profile_id::text,
         target_type,
         target_id,
         reason,
         details,
         status,
         reviewed_by::text,
         reviewed_at::text,
         created_at::text`,
      [report.id, input.createdBy]
    );

    return {
      report: mapReport(reportUpdate.rows[0]),
      action: mapAction(actionResult.rows[0]),
    };
  });
}
