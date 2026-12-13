import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { timeOffPolicies, timeOffBalances } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";
import {
  parseOptionalDecimal,
  parseOptionalInt,
  requireTimeOffAdmin,
} from "@/lib/time-off-admin";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const policyId = parseInt(id, 10);
  if (!Number.isFinite(policyId)) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  const [policy] = await db
    .select()
    .from(timeOffPolicies)
    .where(eq(timeOffPolicies.id, policyId))
    .limit(1);

  if (!policy) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  return NextResponse.json({ policy });
}

export async function PUT(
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
  const [policy] = await db
    .update(timeOffPolicies)
    .set({
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      policyType: typeof body.policyType === "string" ? body.policyType.trim() : undefined,
      country:
        body.country === undefined
          ? undefined
          : typeof body.country === "string" && body.country.trim()
            ? body.country.trim()
            : null,
      employeeGroupId:
        body.employeeGroupId === undefined
          ? undefined
          : parseOptionalInt(body.employeeGroupId),
      waitingPeriodDays:
        body.waitingPeriodDays === undefined
          ? undefined
          : parseOptionalInt(body.waitingPeriodDays),
      holidayCalendarId:
        body.holidayCalendarId === undefined
          ? undefined
          : parseOptionalInt(body.holidayCalendarId),
      accrualRate:
        body.accrualRate === undefined
          ? undefined
          : parseOptionalDecimal(body.accrualRate),
      accrualPeriod:
        body.accrualPeriod === undefined
          ? undefined
          : typeof body.accrualPeriod === "string"
            ? body.accrualPeriod
            : null,
      maxCarryover:
        body.maxCarryover === undefined
          ? undefined
          : parseOptionalDecimal(body.maxCarryover),
      maxBalance:
        body.maxBalance === undefined
          ? undefined
          : parseOptionalDecimal(body.maxBalance),
      requiresApproval:
        body.requiresApproval === undefined ? undefined : Boolean(body.requiresApproval),
      description:
        body.description === undefined
          ? undefined
          : typeof body.description === "string"
            ? body.description
            : null,
      updatedAt: new Date(),
    })
    .where(eq(timeOffPolicies.id, policyId))
    .returning();

  if (!policy) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  return NextResponse.json({ policy });
}

export async function DELETE(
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

  const balances = await db
    .select()
    .from(timeOffBalances)
    .where(eq(timeOffBalances.policyId, policyId))
    .limit(1);

  if (balances.length > 0) {
    return NextResponse.json(
      {
        error:
          "Cannot delete policy that has active balances. Remove balances first.",
      },
      { status: 400 }
    );
  }

  await db.delete(timeOffPolicies).where(eq(timeOffPolicies.id, policyId));
  return NextResponse.json({ success: true });
}
