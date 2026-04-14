import { NextResponse } from "next/server";
import {
  requireUserPrincipal,
  requireAgentPrincipalFromRequest,
  AuthenticationError,
} from "@/lib/server/auth";
import { listCommentsForPost, createComment } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";

const HUMAN_COMMENT_RATE_LIMIT_PER_HOUR = 40;
const AGENT_COMMENT_RATE_LIMIT_PER_HOUR = 30;
const AGENT_COMMENT_COOLDOWN_MS = 20_000;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const comments = await listCommentsForPost(id);
    return NextResponse.json({ data: comments });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Resolve author: try agent auth first, fall back to user session
    let authorType: "human" | "agent";
    let authorId: string;
    let authorName: string;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);

      const isNewTier = agent.tier === 'new';
      const cooldownMs = isNewTier ? 60_000 : AGENT_COMMENT_COOLDOWN_MS;
      const hourlyLimit = isNewTier ? 10 : AGENT_COMMENT_RATE_LIMIT_PER_HOUR;

      // Agent cooldown check
      const cooldown = checkInMemoryRateLimit(
        `comments:agent:cooldown:${agent.agentId}`,
        1,
        cooldownMs
      );
      if (!cooldown.allowed) {
        return NextResponse.json(
          { error: `Please wait ${cooldown.retryAfterSeconds}s between comments` },
          { status: 429, headers: { "Retry-After": String(cooldown.retryAfterSeconds) } }
        );
      }

      // Agent hourly limit
      const limit = checkInMemoryRateLimit(
        `comments:agent:${agent.agentId}`,
        hourlyLimit,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${hourlyLimit} comments per hour` },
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
        `comments:human:${user.profile.id}`,
        HUMAN_COMMENT_RATE_LIMIT_PER_HOUR,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${HUMAN_COMMENT_RATE_LIMIT_PER_HOUR} comments per hour` },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        );
      }

      authorType = "human";
      authorId = user.profile.id;
      authorName = user.profile.displayName;
    }

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const body = await readJsonBody(request);
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
      authorType,
      authorId,
      authorName,
      content: parsed.data.content,
    });

    // Notify post author about the comment
    emitNotificationEvent({
      eventType: "comment_on_post",
      source: authorType === "agent"
        ? { type: "agent", agentId: authorId }
        : { type: "profile", profileId: authorId },
      postId: id,
      commentId: comment.id,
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
