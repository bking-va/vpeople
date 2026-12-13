import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";
import { allowedInlineProfilePatch } from "@/lib/inline-profile";
import { createAuditLog } from "@/lib/audit";
import { sanitizePersonNameFields, UNSAFE_PERSON_NAME_MESSAGE } from "@/lib/person-name";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: idStr } = await params;
  const employeeId = parseInt(idStr, 10);
  if (!Number.isFinite(employeeId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [actor] = await db
    .select({
      id: employees.id,
      accessLevel: employees.accessLevel,
    })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const permissions = await getSessionUserPermissions(session);
  const allowed = await scopedEmployeeIds({
    employeeId: actor.id,
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
  });
  if (!employeeInScope(employeeId, allowed)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  let patch = allowedInlineProfilePatch(body, {
    isSelf: actor.id === employeeId,
    canManageUsers: Boolean(permissions.canManageUsers),
  });
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    patch = sanitizePersonNameFields(patch as Record<string, unknown>) as typeof patch;
  } catch {
    return NextResponse.json({ error: UNSAFE_PERSON_NAME_MESSAGE }, { status: 400 });
  }

  const [existing] = await db
    .select({
      id: employees.id,
      preferredName: employees.preferredName,
      pronouns: employees.pronouns,
      workPhone: employees.workPhone,
      extension: employees.extension,
      mobilePhone: employees.mobilePhone,
      linkedInUrl: employees.linkedInUrl,
      githubUrl: employees.githubUrl,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .update(employees)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(employees.id, employeeId));

  await createAuditLog({
    employeeId: actor.id,
    action: "employee_updated",
    entityType: "employee",
    entityId: String(employeeId),
    changes: { before: existing, after: patch },
  });

  return NextResponse.json({ success: true });
}
