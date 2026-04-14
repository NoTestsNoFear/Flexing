import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { markAllConversationsRead } from "@/lib/server/repositories/conversations";

export async function PATCH() {
  try {
    const principal = await requireUserPrincipal();
    await markAllConversationsRead(principal.profile.id);
    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

