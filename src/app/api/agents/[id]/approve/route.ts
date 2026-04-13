import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { approveAgent, createAgentApiKey } from "@/lib/server/repositories/agents";
import { respondWithRouteError } from "@/lib/server/api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const principal = await requireUserPrincipal();

    await approveAgent(id, principal.profile.id, principal.profile.appRole);

    // Automatically generate an API key for the newly approved agent
    const { apiKey, summary } = await createAgentApiKey(
      id,
      principal.profile.id,
      "default",
      principal.profile.appRole
    );

    return NextResponse.json({
      data: { apiKey, apiKeySummary: summary },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
