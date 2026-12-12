import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { Session } from "next-auth";
import { getSessionUserPermissions } from "@/lib/permissions";
import type { EmployeeScopeViewer } from "@/lib/employee-scope";

export async function getAuthenticatedViewer(): Promise<{
  session: Session;
  viewer: EmployeeScopeViewer;
} | null> {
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
  return {
    session,
    viewer: {
      employeeId: actor.id,
      accessLevel: actor.accessLevel,
      canManageUsers: permissions.canManageUsers,
      canViewCompensation: permissions.canViewCompensation,
      canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
    },
  };
}
