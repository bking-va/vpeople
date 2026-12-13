import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { getSessionUserPermissions } from "@/lib/permissions";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";
import { canReviewProfileChange } from "@/lib/self-service";
import { listProfileChanges, submitProfileChange } from "@/lib/profile-changes";

async function actorFromSession() {
  const session = await auth();
  if (!session?.user?.employeeId) return null;
  const [actor] = await db
    .select({
      id: employees.id,
      accessLevel: employees.accessLevel,
    })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!actor) return null;
  const permissions = await getSessionUserPermissions(session);
  return { actor, permissions };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await actorFromSession();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const employeeId = parseInt((await params).id, 10);
  if (!Number.isFinite(employeeId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { actor, permissions } = context;
  const viewer = {
    employeeId: actor.id,
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
  };
  const allowed = await scopedEmployeeIds(viewer);
  if (!employeeInScope(employeeId, allowed)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const canReview = canReviewProfileChange({
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
  });
  const isSelf = actor.id === employeeId;
  if (!isSelf && !canReview) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const requests = await listProfileChanges({
    employeeId,
    viewer,
    isSelf,
    canReview,
  });
  return NextResponse.json({ requests });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await actorFromSession();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const employeeId = parseInt((await params).id, 10);
  if (!Number.isFinite(employeeId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const result = await submitProfileChange({
    employeeId,
    actorId: context.actor.id,
    isSelf: context.actor.id === employeeId,
    group: typeof body.group === "string" ? body.group : "",
    payload: body.payload && typeof body.payload === "object" ? body.payload : body,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ request: result.request }, { status: 201 });
}
