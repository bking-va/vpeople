import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobOpenings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "admin" && session.user.role !== "full_admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const openingId = parseInt(id, 10);
  if (!Number.isFinite(openingId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [source] = await db
    .select()
    .from(jobOpenings)
    .where(eq(jobOpenings.id, openingId))
    .limit(1);
  if (!source) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [copy] = await db
    .insert(jobOpenings)
    .values({
      title: `${source.title} (copy)`,
      departmentId: source.departmentId,
      locationId: source.locationId,
      hiringLeadId: source.hiringLeadId,
      status: "draft",
      employmentType: source.employmentType,
      description: source.description,
      requirements: source.requirements,
      openDate: null,
      closeDate: null,
      locationRequirement: source.locationRequirement,
      locationMaxDistanceKm: source.locationMaxDistanceKm,
      locationWeight: source.locationWeight,
      rfrNumber: source.rfrNumber,
      internalJobCode: source.internalJobCode,
      interviewGuideUrl: source.interviewGuideUrl,
    })
    .returning();
  return NextResponse.json(copy);
}
