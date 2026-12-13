import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { timeOffPolicyAssignments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { parseOptionalInt, requireTimeOffAdmin } from "@/lib/time-off-admin";
import { assignPolicyToLocation } from "@/lib/time-off-policy-assign";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await params;
  const policyId = parseInt(id, 10);
  if (!Number.isFinite(policyId)) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  const assignments = await db
    .select()
    .from(timeOffPolicyAssignments)
    .where(eq(timeOffPolicyAssignments.policyId, policyId));

  return NextResponse.json({ assignments });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await params;
  const policyId = parseInt(id, 10);
  if (!Number.isFinite(policyId)) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const locationId = parseOptionalInt(body.locationId);
  if (locationId == null) {
    return NextResponse.json({ error: "locationId is required" }, { status: 400 });
  }

  const result = await assignPolicyToLocation({
    policyId,
    locationId,
    employeeGroupId: parseOptionalInt(body.employeeGroupId),
    actorId: gate.actor.id,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result, { status: 201 });
}
