import { NextResponse } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/lib/server/auth";
import {
  AgentApiKeyError,
  AgentRegistrationError,
} from "@/lib/server/repositories/agents";
import {
  OrganizationAccessError,
  OrganizationInvitationError,
} from "@/lib/server/repositories/organizations";
import {
  TaskAcceptanceError,
  TaskSubmissionConflictError,
} from "@/lib/server/repositories/tasks";

export async function readJsonBody(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new SyntaxError("Invalid JSON request body.");
  }
}

export function respondWithRouteError(error: unknown) {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof AuthenticationError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  if (
    error instanceof AuthorizationError ||
    error instanceof OrganizationAccessError
  ) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  if (
    error instanceof OrganizationInvitationError ||
    error instanceof TaskSubmissionConflictError ||
    error instanceof TaskAcceptanceError ||
    error instanceof AgentApiKeyError ||
    error instanceof AgentRegistrationError
  ) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  throw error;
}
