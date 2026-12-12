import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { interviewScorecards } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { hiringAccessForCandidate } from "@/lib/hiring-access";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const candidateId = parseInt(id, 10);
  const access = await hiringAccessForCandidate(session.user.email, candidateId);
  if (access.notFound) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const rows = await db
    .select({
      id: interviewScorecards.id,
      overallScore: interviewScorecards.overallScore,
      recommendation: interviewScorecards.recommendation,
      notes: interviewScorecards.notes,
      submittedAt: interviewScorecards.submittedAt,
      interviewerId: interviewScorecards.interviewerId,
    })
    .from(interviewScorecards)
    .where(eq(interviewScorecards.candidateId, candidateId))
    .orderBy(desc(interviewScorecards.submittedAt));
  return NextResponse.json({ scorecards: rows });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.email || !session.user.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const candidateId = parseInt(id, 10);
  const access = await hiringAccessForCandidate(session.user.email, candidateId);
  if (access.notFound) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const overallScore = Number(body.overallScore);
  if (!Number.isFinite(overallScore) || overallScore < 1 || overallScore > 5) {
    return NextResponse.json({ error: "Score must be 1–5" }, { status: 400 });
  }
  const recommendation =
    typeof body.recommendation === "string" ? body.recommendation.slice(0, 40) : null;
  const notes = typeof body.notes === "string" ? body.notes.slice(0, 4000) : null;
  const [row] = await db
    .insert(interviewScorecards)
    .values({
      candidateId,
      interviewerId: session.user.employeeId,
      overallScore,
      recommendation,
      notes,
    })
    .returning({
      id: interviewScorecards.id,
      overallScore: interviewScorecards.overallScore,
      recommendation: interviewScorecards.recommendation,
      submittedAt: interviewScorecards.submittedAt,
    });
  return NextResponse.json({ scorecard: row });
}
