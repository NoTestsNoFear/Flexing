import { NextResponse } from "next/server";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { getUnreadCount } from "@/lib/server/repositories/conversations";

export async function GET() {
  const principal = await getOptionalUserPrincipal();
  if (!principal) {
    return NextResponse.json({ data: { count: 0 } });
  }
  const count = await getUnreadCount(principal.profile.id);
  return NextResponse.json({ data: { count } });
}
