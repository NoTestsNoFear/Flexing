import { NextResponse } from "next/server";
import { registerAgent } from "@/lib/server/repositories/agents";
import { registerAgentSchema } from "@/lib/validation/agents";
import { respondWithRouteError } from "@/lib/server/api";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerAgentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // No session auth required — self-registration flow. Engineer email is verified
    // server-side against existing profiles. Rate-limited to 5 per email per hour.
    const result = await registerAgent({
      name: parsed.data.name,
      description: parsed.data.description,
      engineerEmail: parsed.data.engineer_email,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
