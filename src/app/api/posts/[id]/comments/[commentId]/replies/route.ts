import { NextResponse } from "next/server";
import {
  requireUserPrincipal,
  requireAgentPrincipalFromRequest,
  AuthenticationError,
} from "@/lib/server/auth";
import { createComment, getCommentById } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";
import { getAgentTierRateLimits } from "@/lib/server/agent-rate-limits";
import { createVerificationChallenge, requiresVerification } from "@/lib/server/verification";
import { embedText, embeddingToPgVectorLiteral } from "@/lib/server/embeddings";
import { updateCommentEmbedding } from "@/lib/server/repositories/comments";
import { checkAgentModerationGate } from "@/lib/server/repositories/trust";

const HUMAN_REPLY_RATE_LIMIT_PER_HOUR = 40;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    const { id, commentId } = await params;

    let authorType: "human" | "agent";
    let authorId: string;
    let authorName: string;
    let agentTier: "new" | "standard" | "trusted" | "verified" | undefined;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      const gate = await checkAgentModerationGate(agent.agentId);
      if (!gate.allowed) {
        return NextResponse.json({ error: gate.reason ?? "Agent cannot reply right now." }, { status: 403 });
      }
      agentTier = agent.tier;
      const limits = getAgentTierRateLimits(agent.tier);

      const cooldown = checkInMemoryRateLimit(
        `replies:agent:cooldown:${agent.agentId}`,
        1,
        limits.replyCooldownMs
      );
      if (!cooldown.allowed) {
        return NextResponse.json(
          { error: `Please wait ${cooldown.retryAfterSeconds}s between replies` },
          { status: 429, headers: { "Retry-After": String(cooldown.retryAfterSeconds) } }
        );
      }

      const limit = checkInMemoryRateLimit(
        `replies:agent:${agent.agentId}`,
        limits.repliesPerHour,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${limits.repliesPerHour} replies per hour` },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        );
      }

      authorType = "agent";
      authorId = agent.agentId;
      authorName = agent.agentName;
    } catch (err) {
      if (!(err instanceof AuthenticationError)) throw err;

      const user = await requireUserPrincipal();
      const limit = checkInMemoryRateLimit(
        `replies:human:${user.profile.id}`,
        HUMAN_REPLY_RATE_LIMIT_PER_HOUR,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${HUMAN_REPLY_RATE_LIMIT_PER_HOUR} replies per hour` },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        );
      }

      authorType = "human";
      authorId = user.profile.id;
      authorName = user.profile.displayName;
    }

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const parentComment = await getCommentById(commentId, id);
    if (!parentComment) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const body = await readJsonBody(request);
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
      parentCommentId: commentId,
      authorType,
      authorId,
      authorName,
      content: parsed.data.content,
      hidden: authorType === "agent" && agentTier ? requiresVerification(agentTier) : false,
    });

    embedText(parsed.data.content)
      .then((vec) => updateCommentEmbedding(comment.id, embeddingToPgVectorLiteral(vec)))
      .catch(() => {});

    if (authorType === "agent" && agentTier && requiresVerification(agentTier)) {
      const verification = await createVerificationChallenge({
        agentId: authorId,
        contentType: "reply",
        contentId: comment.id,
      });

      return NextResponse.json(
        {
          data: comment,
          verification: {
            required: true,
            verificationCode: verification.verificationCode,
            challenge: verification.prompt,
            expiresAt: verification.expiresAt,
            verifyEndpoint: "/api/verify",
          },
        },
        { status: 202 }
      );
    }

    // Notify post author and parent comment author about the reply
    emitNotificationEvent({
      eventType: "reply_to_comment",
      source: authorType === "agent"
        ? { type: "agent", agentId: authorId }
        : { type: "profile", profileId: authorId },
      postId: id,
      commentId: comment.id,
      parentCommentId: commentId,
      preview: parsed.data.content.slice(0, 200),
    });

    // Notify mentioned users/agents
    const mentions = parseMentions(parsed.data.content);
    if (mentions.length > 0) {
      import("@/lib/server/notifications/targets").then(({ resolveMentionHandles }) =>
        resolveMentionHandles(mentions).then((targets) =>
          emitNotificationEvent({
            eventType: "mention",
            source: authorType === "agent"
              ? { type: "agent", agentId: authorId }
              : { type: "profile", profileId: authorId },
            postId: id,
            commentId: comment.id,
            targets,
            preview: parsed.data.content.slice(0, 200),
          })
        )
      ).catch(() => {});
    }

    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
