import { NextResponse } from "next/server";
import { requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import { verifyChallengeSchema } from "@/lib/validation/verification";
import { verifyChallenge } from "@/lib/server/verification";

export async function POST(request: Request) {
  try {
    await requireAgentPrincipalFromRequest(request);

    const body = await readJsonBody(request);
    const parsed = verifyChallengeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const result = await verifyChallenge({
      verificationCode: parsed.data.verificationCode,
      answer: parsed.data.answer,
    });

    const status = result.success ? 200 : result.status === "expired" ? 410 : 400;
    return NextResponse.json({ data: result }, { status });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
