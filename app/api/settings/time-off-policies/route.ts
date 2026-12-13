import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { timeOffPolicies } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import {
  parseOptionalDecimal,
  parseOptionalInt,
  requireTimeOffAdmin,
} from "@/lib/time-off-admin";

export async function GET() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const policies = await db
    .select()
    .from(timeOffPolicies)
    .orderBy(timeOffPolicies.name);

  return NextResponse.json({ policies });
}

export async function POST(request: NextRequest) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const policyType = typeof body.policyType === "string" ? body.policyType.trim() : "";
  if (!name || !policyType) {
    return NextResponse.json(
      { error: "Name and policy type are required" },
      { status: 400 }
    );
  }

  const [policy] = await db
    .insert(timeOffPolicies)
    .values({
      name,
      policyType,
      country: typeof body.country === "string" && body.country.trim() ? body.country.trim() : null,
      employeeGroupId: parseOptionalInt(body.employeeGroupId),
      waitingPeriodDays: parseOptionalInt(body.waitingPeriodDays),
      holidayCalendarId: parseOptionalInt(body.holidayCalendarId),
      accrualRate: parseOptionalDecimal(body.accrualRate),
      accrualPeriod: typeof body.accrualPeriod === "string" ? body.accrualPeriod : null,
      maxCarryover: parseOptionalDecimal(body.maxCarryover),
      maxBalance: parseOptionalDecimal(body.maxBalance),
      requiresApproval: body.requiresApproval !== undefined ? Boolean(body.requiresApproval) : true,
      description: typeof body.description === "string" ? body.description : null,
    })
    .returning();

  return NextResponse.json({ policy }, { status: 201 });
}
