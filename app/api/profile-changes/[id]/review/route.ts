import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { getSessionUserPermissions } from "@/lib/permissions";
import { reviewProfileChange } from "@/lib/profile-changes";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestId = parseInt((await params).id, 10);
  if (!Number.isFinite(requestId)) {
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
  const body = await request.json().catch(() => ({}));
  const action = body.action === "reject" ? "reject" : body.action === "approve" ? "approve" : null;
  if (!action) {
    return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
  }

  const result = await reviewProfileChange({
    requestId,
    actorId: actor.id,
    viewer: {
      employeeId: actor.id,
      accessLevel: actor.accessLevel,
      canManageUsers: permissions.canManageUsers,
    },
    action,
    notes: typeof body.notes === "string" ? body.notes : null,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ request: result.request });
}
