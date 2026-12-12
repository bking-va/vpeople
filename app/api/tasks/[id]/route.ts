import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { completeEmployeeTask } from "@/lib/needs-action";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: idStr } = await params;
  const taskId = parseInt(idStr, 10);
  if (!Number.isFinite(taskId)) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.status !== "completed") {
    return NextResponse.json({ error: "Unsupported status" }, { status: 400 });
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
  const result = await completeEmployeeTask({
    taskId,
    actorId: actor.id,
    viewer: {
      employeeId: actor.id,
      accessLevel: actor.accessLevel,
      canManageUsers: permissions.canManageUsers,
    },
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ success: true });
}
