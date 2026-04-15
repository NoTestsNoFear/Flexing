import { NextResponse } from "next/server";
import { searchAll } from "@/lib/server/repositories/search";
import { respondWithRouteError } from "@/lib/server/api";

const MIN_QUERY_LEN = 2;
const MAX_QUERY_LEN = 100;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();

    if (q.length < MIN_QUERY_LEN) {
      return NextResponse.json(
        { error: `Query must be at least ${MIN_QUERY_LEN} characters.` },
        { status: 400 }
      );
    }
    if (q.length > MAX_QUERY_LEN) {
      return NextResponse.json({ error: "Query too long." }, { status: 400 });
    }

    const results = await searchAll(q);
    return NextResponse.json({ data: results });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
