import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { employeeGroups, employees } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { parseOptionalInt, requireTimeOffAdmin } from "@/lib/time-off-admin";

export async function GET() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const groups = await db.select().from(employeeGroups).orderBy(employeeGroups.name);
  return NextResponse.json({ groups });
}

export async function POST(request: NextRequest) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const [group] = await db
    .insert(employeeGroups)
    .values({
      name,
      description: typeof body.description === "string" ? body.description.trim() : null,
    })
    .returning();

  return NextResponse.json({ group }, { status: 201 });
}

/** Assign an employee to a People Ops group. Does not invent group names. */
export async function PUT(request: NextRequest) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const body = await request.json().catch(() => ({}));
  const employeeId = parseOptionalInt(body.employeeId);
  if (employeeId == null) {
    return NextResponse.json({ error: "employeeId is required" }, { status: 400 });
  }
  const employeeGroupId = parseOptionalInt(body.employeeGroupId);

  const [employee] = await db
    .update(employees)
    .set({ employeeGroupId, updatedAt: new Date() })
    .where(eq(employees.id, employeeId))
    .returning({
      id: employees.id,
      employeeGroupId: employees.employeeGroupId,
    });

  if (!employee) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  return NextResponse.json({ employee });
}
