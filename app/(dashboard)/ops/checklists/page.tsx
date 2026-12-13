import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { canViewTerminationDetails } from "@/lib/authz";
import { isPeopleOps, redactChecklistBoardRows } from "@/lib/checklist-match";
import { loadChecklistBoard } from "@/lib/checklists";
import { ChecklistBoard } from "@/components/checklist-board";

export default async function ChecklistBoardPage() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    redirect("/auth/signin");
  }

  const [actor] = await db
    .select({ accessLevel: employees.accessLevel })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  const permissions = await getSessionUserPermissions(session);
  if (
    !isPeopleOps({
      accessLevel: actor?.accessLevel,
      canManageUsers: permissions.canManageUsers,
      sessionRole: session.user.role,
    })
  ) {
    redirect("/people");
  }

  const today = new Date().toISOString().slice(0, 10);
  const canViewTermDetails = canViewTerminationDetails({
    isViewingSelf: false,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo === true,
  });
  const rows = redactChecklistBoardRows(
    await loadChecklistBoard(today),
    canViewTermDetails,
    today
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checklist board</h1>
        <p className="text-muted-foreground">
          Active onboarding and offboarding checklists. In-app only — vPeople
          does not email employees.
        </p>
      </div>
      <ChecklistBoard rows={rows} canViewTerminationDetails={canViewTermDetails} />
    </div>
  );
}
