import { NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { webhookRegistrationSchema } from "@/lib/validation/notifications";
import {
  getWebhookForAgent,
  upsertWebhook,
  deleteWebhook,
} from "@/lib/server/repositories/webhooks";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const webhook = await getWebhookForAgent(id);
    if (!webhook) {
      return NextResponse.json({ data: null });
    }

    return NextResponse.json({
      data: { id: webhook.id, url: webhook.url, active: webhook.active },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await readJsonBody(request);
    const parsed = webhookRegistrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    // Generate a plaintext secret and store its hash
    const plaintextSecret = `whsec_${randomBytes(24).toString("hex")}`;
    const hashedSecret = createHash("sha256").update(plaintextSecret).digest("hex");

    const webhook = await upsertWebhook(id, parsed.data.url, hashedSecret);

    return NextResponse.json({
      data: {
        id: webhook.id,
        url: webhook.url,
        secret: plaintextSecret, // shown once
        active: webhook.active,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await params;
    if (agent.agentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteWebhook(id);
    return NextResponse.json({ data: { deleted: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
