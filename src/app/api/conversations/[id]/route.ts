import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import {
  deleteEmptyConversationForParticipant,
  getConversationById,
} from "@/lib/server/repositories/conversations";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const conversation = await getConversationById(id, principal.profile.id);

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    return NextResponse.json({ data: conversation });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const deleted = await deleteEmptyConversationForParticipant(id, principal.profile.id);
    return NextResponse.json({ data: { deleted } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
