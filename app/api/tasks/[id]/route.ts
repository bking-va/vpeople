import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employeeTasks, employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { isPeopleOps } from "@/lib/checklist-match";
import { canCompleteAssignedTask } from "@/lib/task-completion";
import { markTaskDone } from "@/lib/checklists";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const taskId = parseInt(id, 10);
  if (!Number.isFinite(taskId)) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const [actor] = await db
    .select({ id: employees.id, accessLevel: employees.accessLevel })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [task] = await db
    .select()
    .from(employeeTasks)
    .where(eq(employeeTasks.id, taskId))
    .limit(1);
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const permissions = await getSessionUserPermissions(session);
  const peopleOps = isPeopleOps({
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
    sessionRole: session.user.role,
  });
  if (
    !canCompleteAssignedTask({
      isPeopleOps: peopleOps,
      actorId: actor.id,
      assignedToId: task.assignedToId,
    })
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (body?.status !== "completed") {
    return NextResponse.json({ error: "Unsupported status" }, { status: 400 });
  }

  const result = await markTaskDone({
    taskId,
    actorId: actor.id,
    isPeopleOps: peopleOps,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ task: { id: result.task.id, status: result.task.status } });
}
