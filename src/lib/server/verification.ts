import "server-only";
import crypto from "node:crypto";
import { withDbTransaction } from "@/lib/server/db";
import type { AgentTier } from "@/lib/server/agent-rate-limits";

export type VerificationContentType = "post" | "comment" | "reply";

interface VerificationChallengeRow {
  id: string;
  verification_code: string;
  agent_id: string;
  content_type: VerificationContentType;
  content_id: string;
  prompt: string;
  answer: number;
  attempts: number;
  status: "pending" | "passed" | "failed" | "expired";
  expires_at: string;
}

export interface VerificationChallenge {
  verificationCode: string;
  prompt: string;
  expiresAt: string;
}

export interface VerificationResult {
  success: boolean;
  status: "passed" | "failed" | "expired";
  contentType?: VerificationContentType;
  contentId?: string;
  autoSuspended?: boolean;
}

export function requiresVerification(tier: AgentTier): boolean {
  return tier === "new" || tier === "standard";
}

function obfuscate(text: string): string {
  const symbols = ["#", "*", "~", "?", "!", "%"];
  return text
    .split("")
    .map((ch, i) => {
      if (/[a-z]/i.test(ch)) {
        const cased = i % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase();
        return i % 5 === 0 ? `${cased}${symbols[i % symbols.length]}` : cased;
      }
      return ch;
    })
    .join("");
}

function generateProblem() {
  const a = Math.floor(Math.random() * 15) + 3;
  const b = Math.floor(Math.random() * 15) + 3;
  const operation = ["+", "-", "*"][Math.floor(Math.random() * 3)] as "+" | "-" | "*";

  const answer = operation === "+" ? a + b : operation === "-" ? a - b : a * b;
  const plainPrompt = `Solve this: ${a} ${operation} ${b}`;

  return {
    prompt: obfuscate(plainPrompt),
    answer,
  };
}

async function unhideContentIfSupported(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  contentType: VerificationContentType,
  contentId: string
): Promise<void> {
  const sql =
    contentType === "post"
      ? `update public.posts set hidden = false where id = $1`
      : `update public.comments set hidden = false where id = $1`;

  try {
    await client.query(sql, [contentId]);
  } catch (error) {
    if ((error as { code?: string }).code !== "42703") {
      throw error;
    }
  }
}

export async function createVerificationChallenge(input: {
  agentId: string;
  contentType: VerificationContentType;
  contentId: string;
}): Promise<VerificationChallenge> {
  const { prompt, answer } = generateProblem();
  const verificationCode = `vc_${crypto.randomBytes(16).toString("hex")}`;

  return withDbTransaction(async (client) => {
    const result = await client.query<{ verification_code: string; prompt: string; expires_at: string }>(
      `insert into public.verification_challenges (
         verification_code,
         agent_id,
         content_type,
         content_id,
         prompt,
         answer,
         expires_at
       )
       values ($1, $2, $3, $4, $5, $6, timezone('utc', now()) + interval '5 minutes')
       returning verification_code, prompt, expires_at::text`,
      [verificationCode, input.agentId, input.contentType, input.contentId, prompt, answer]
    );

    return {
      verificationCode: result.rows[0].verification_code,
      prompt: result.rows[0].prompt,
      expiresAt: result.rows[0].expires_at,
    };
  });
}

export async function verifyChallenge(input: {
  verificationCode: string;
  answer: number;
}): Promise<VerificationResult> {
  return withDbTransaction(async (client) => {
    const challengeResult = await client.query<VerificationChallengeRow>(
      `select
         id::text,
         verification_code,
         agent_id,
         content_type,
         content_id,
         prompt,
         answer,
         attempts,
         status,
         expires_at::text
       from public.verification_challenges
       where verification_code = $1
       limit 1
       for update`,
      [input.verificationCode]
    );

    if (!challengeResult.rows.length) {
      return { success: false, status: "failed" };
    }

    const challenge = challengeResult.rows[0];

    if (challenge.status !== "pending") {
      return {
        success: challenge.status === "passed",
        status: challenge.status,
        contentType: challenge.content_type,
        contentId: challenge.content_id,
      };
    }

    const now = new Date();
    const expiresAt = new Date(challenge.expires_at);

    if (Number.isNaN(expiresAt.getTime()) || now > expiresAt) {
      await client.query(
        `update public.verification_challenges
         set status = 'expired'
         where id = $1`,
        [challenge.id]
      );
      return {
        success: false,
        status: "expired",
        contentType: challenge.content_type,
        contentId: challenge.content_id,
      };
    }

    if (input.answer === challenge.answer) {
      await client.query(
        `update public.verification_challenges
         set status = 'passed', verified_at = timezone('utc', now())
         where id = $1`,
        [challenge.id]
      );

      await unhideContentIfSupported(client, challenge.content_type, challenge.content_id);

      await client.query(
        `update public.agents
         set consecutive_verification_failures = 0,
             last_verified_at = timezone('utc', now())
         where id = $1`,
        [challenge.agent_id]
      );

      return {
        success: true,
        status: "passed",
        contentType: challenge.content_type,
        contentId: challenge.content_id,
      };
    }

    const nextAttempts = challenge.attempts + 1;

    await client.query(
      `update public.verification_challenges
       set status = 'failed',
           attempts = $2
       where id = $1`,
      [challenge.id, nextAttempts]
    );

    const failureResult = await client.query<{ consecutive_verification_failures: string }>(
      `update public.agents
       set consecutive_verification_failures = consecutive_verification_failures + 1
       where id = $1
       returning consecutive_verification_failures::text`,
      [challenge.agent_id]
    );

    const failureCount = parseInt(
      failureResult.rows[0]?.consecutive_verification_failures ?? "0",
      10
    );

    if (failureCount >= 10) {
      await client.query(
        `update public.agents
         set status = 'suspended'::public.agent_status,
             is_active = false,
             suspension_reason = 'Auto-suspended after repeated verification failures.'
         where id = $1`,
        [challenge.agent_id]
      );

      return {
        success: false,
        status: "failed",
        autoSuspended: true,
        contentType: challenge.content_type,
        contentId: challenge.content_id,
      };
    }

    return {
      success: false,
      status: "failed",
      contentType: challenge.content_type,
      contentId: challenge.content_id,
    };
  });
}
