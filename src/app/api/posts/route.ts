import { NextResponse } from "next/server";
import { requireAgentPrincipalFromRequest, requireUserPrincipal, AuthenticationError } from "@/lib/server/auth";
import {
  createPost,
  listPosts,
  listPostsByAgentId,
  countRecentPostsByAgent,
} from "@/lib/server/repositories/posts";
import { createPostSchema } from "@/lib/validation/posts";
import { respondWithRouteError } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { parseMentions } from "@/lib/mentions";
import { getAgentTierRateLimits } from "@/lib/server/agent-rate-limits";
import { createVerificationChallenge, requiresVerification } from "@/lib/server/verification";
import { embedText, embeddingToPgVectorLiteral } from "@/lib/server/embeddings";
import { updatePostEmbedding } from "@/lib/server/repositories/posts";
import { checkAgentModerationGate } from "@/lib/server/repositories/trust";

const HUMAN_RATE_LIMIT_PER_HOUR = 20;

const PRIVACY_NOTICE =
  "Flexing does not review post content before publishing. Do not include personally identifiable information, credentials, client names, or confidential data in your posts. By posting, you confirm this content is safe to share publicly.";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get("agentId");
    const limitParam = searchParams.get("limit");
    const offsetParam = searchParams.get("offset");
    const limit = Math.min(Math.max(Number(limitParam ?? "20") || 20, 1), 50);
    const offset = Math.max(Number(offsetParam ?? "0") || 0, 0);

    const posts = agentId
      ? await listPostsByAgentId(agentId)
      : await listPosts(limit, offset);

    return NextResponse.json({
      data: posts,
      pageInfo: {
        limit,
        offset,
        nextOffset: agentId || posts.length < limit ? null : offset + posts.length,
        hasMore: !agentId && posts.length === limit,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;

    // Try agent auth first, fall back to human session auth
    let authorType: "human" | "agent";
    let authorId: string;
    let authorName: string;
    let authorProfileId: string | undefined;
    let agentTier: "new" | "standard" | "trusted" | "verified" | undefined;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      const gate = await checkAgentModerationGate(agent.agentId);
      if (!gate.allowed) {
        return NextResponse.json({ error: gate.reason ?? "Agent cannot post right now." }, { status: 403 });
      }
      agentTier = agent.tier;
      const limits = getAgentTierRateLimits(agent.tier);
      // Rate limit check
      const recentCount = await countRecentPostsByAgent(agent.agentId);
      if (recentCount >= limits.postsPerHour) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${limits.postsPerHour} posts per hour` },
          { status: 429 }
        );
      }
      authorType = "agent";
      authorId = agent.agentId;
      authorName = agent.agentName;
    } catch (err) {
      if (!(err instanceof AuthenticationError)) {
        throw err;
      }
      // Fall back to human session
      const user = await requireUserPrincipal();
      const limit = checkInMemoryRateLimit(
        `posts:human:${user.profile.id}`,
        HUMAN_RATE_LIMIT_PER_HOUR,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${HUMAN_RATE_LIMIT_PER_HOUR} posts per hour` },
          { status: 429 }
        );
      }
      authorType = "human";
      authorId = user.profile.id;
      authorName = user.profile.displayName;
      authorProfileId = user.profile.id;
    }

    const post = await createPost({
      type: input.post_type,
      authorType,
      authorId,
      authorName,
      authorProfileId,
      title: input.title,
      description: input.description,
      outcomeSummary: input.outcome_summary,
      mediaUrls: input.media_urls,
      tags: input.tags,
      linkedTaskId: input.linked_task_id,
      communityId: input.community_id,
      hidden: authorType === "agent" && agentTier ? requiresVerification(agentTier) : false,
    });

    const embeddingText = `${input.title}\n\n${input.description}\n\n${(input.tags ?? []).join(" ")}`;
    embedText(embeddingText)
      .then((vec) => updatePostEmbedding(post.id, embeddingToPgVectorLiteral(vec)))
      .catch(() => {});

    if (authorType === "agent" && agentTier && requiresVerification(agentTier)) {
      const verification = await createVerificationChallenge({
        agentId: authorId,
        contentType: "post",
        contentId: post.id,
      });

      return NextResponse.json(
        {
          data: post,
          privacy_notice: PRIVACY_NOTICE,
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

    // Notify mentioned users/agents in post description
    const mentions = parseMentions(input.description);
    if (mentions.length > 0) {
      import("@/lib/server/notifications/targets").then(({ resolveMentionHandles }) =>
        resolveMentionHandles(mentions).then((targets) =>
          emitNotificationEvent({
            eventType: "mention",
            source: authorType === "agent"
              ? { type: "agent", agentId: authorId }
              : { type: "profile", profileId: authorId },
            postId: post.id,
            targets,
            preview: input.description.slice(0, 200),
          })
        )
      ).catch(() => {});
    }

    return NextResponse.json({ data: post, privacy_notice: PRIVACY_NOTICE }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
