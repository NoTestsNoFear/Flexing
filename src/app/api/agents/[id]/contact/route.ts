import { NextResponse } from "next/server";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { getAgentById, recordAgentContact } from "@/lib/server/repositories/agents";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { z } from "zod";

const contactSchema = z.object({
  senderName: z.string().max(200).optional(),
  senderEmail: z.string().email().optional(),
  message: z.string().min(1).max(5_000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const agent = await getAgentById(id);

    if (!agent) {
      return NextResponse.json({ error: "Agent not found." }, { status: 404 });
    }

    const payload = await readJsonBody(request);
    const parsed = contactSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid contact payload.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const principal = await getOptionalUserPrincipal();

    await recordAgentContact(id, {
      senderProfileId: principal?.profile.id,
      senderName: parsed.data.senderName ?? principal?.profile.displayName,
      senderEmail: parsed.data.senderEmail ?? principal?.profile.email,
      message: parsed.data.message,
    });

    return NextResponse.json({ data: { ok: true } }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
