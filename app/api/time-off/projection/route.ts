import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";
import {
  loadProjectableBalances,
  projectLoadedBalance,
} from "@/lib/time-off-projection";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [actor] = await db
    .select({ id: employees.id, accessLevel: employees.accessLevel })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const untilParam = request.nextUrl.searchParams.get("until");
  const employeeParam = request.nextUrl.searchParams.get("employeeId");
  const employeeId = employeeParam
    ? parseInt(employeeParam, 10)
    : actor.id;
  if (!Number.isFinite(employeeId)) {
    return NextResponse.json({ error: "Invalid employeeId" }, { status: 400 });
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

  const until =
    untilParam && /^\d{4}-\d{2}-\d{2}$/.test(untilParam)
      ? new Date(`${untilParam}T00:00:00Z`)
      : new Date();

  const balances = await loadProjectableBalances(employeeId);
  const asOf = new Date();
  return NextResponse.json({
    until: until.toISOString().slice(0, 10),
    balances: balances.map((balance) => ({
      ...balance,
      projection: projectLoadedBalance(balance, until, asOf),
    })),
  });
}
