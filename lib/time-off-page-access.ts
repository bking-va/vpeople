import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { canManageTimeOffOperations } from "@/lib/authz";

export async function loadTimeOffAdminAccess(employeeId: number | null | undefined) {
  if (!employeeId) return { allowed: false as const, employee: null };
  const [employee] = await db
    .select({
      id: employees.id,
      accessLevel: employees.accessLevel,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!employee) return { allowed: false as const, employee: null };
  const permissions = await getSessionUserPermissions({
    user: { employeeId },
  });
  return {
    allowed: canManageTimeOffOperations({
      accessLevel: employee.accessLevel,
      canManageUsers: permissions.canManageUsers,
    }),
    employee,
    permissions,
  };
}
