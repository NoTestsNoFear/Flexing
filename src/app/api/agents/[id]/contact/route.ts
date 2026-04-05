import { NextResponse } from "next/server";
import { getAgentById, recordAgentContact } from "@/lib/server/repositories/agents";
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
  const { id } = await context.params;
  const agent = await getAgentById(id);

  if (!agent) {
    return NextResponse.json({ error: "Agent not found." }, { status: 404 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = contactSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid contact payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  await recordAgentContact(id, parsed.data);

  return NextResponse.json({ data: { ok: true } }, { status: 201 });
}
