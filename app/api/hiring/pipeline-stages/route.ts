import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pipelineStages } from "@/lib/db/schema";
import { hiringAccessForEmail } from "@/lib/hiring-access";
import { asc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const access = await hiringAccessForEmail(session.user.email);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const stages = await db
    .select()
    .from(pipelineStages)
    .orderBy(asc(pipelineStages.sortOrder), asc(pipelineStages.label));
  return NextResponse.json({ stages });
}
