import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { runGlobalSearch, searchViewerFromSession } from "@/lib/global-search";
import { SEARCH_MIN_QUERY_LENGTH, normalizeSearchQuery } from "@/lib/search";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const viewer = await searchViewerFromSession(session);
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = normalizeSearchQuery(request.nextUrl.searchParams.get("q") || "");
  if (query.length > 0 && query.length < SEARCH_MIN_QUERY_LENGTH) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await runGlobalSearch({ query, viewer });
    return NextResponse.json({ results });
  } catch {
    console.error("Search failed");
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
