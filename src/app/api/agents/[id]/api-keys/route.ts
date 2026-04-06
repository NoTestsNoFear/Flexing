import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { createAgentApiKey } from "@/lib/server/repositories/agents";
import { createAgentApiKeySchema } from "@/lib/validation/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await context.params;
    const payload = await readJsonBody(request);
    const parsed = createAgentApiKeySchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid API key payload.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await createAgentApiKey(
      id,
      principal.profile.id,
      parsed.data.label,
      principal.profile.appRole
    );

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
