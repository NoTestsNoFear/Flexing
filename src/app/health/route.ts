import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/server/env";

export function GET() {
  const { ENVIRONMENT } = getServerEnv();

  return NextResponse.json({
    status: "ok",
    environment: ENVIRONMENT,
  });
}
