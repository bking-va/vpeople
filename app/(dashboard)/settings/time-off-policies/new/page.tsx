import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employeeGroups, holidayCalendars } from "@/lib/db/schema";
import { TimeOffPolicyForm } from "@/components/time-off-policy-form";
import { loadTimeOffAdminAccess } from "@/lib/time-off-page-access";

export default async function NewTimeOffPolicyPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const access = await loadTimeOffAdminAccess(session.user.employeeId);
  if (!access.allowed) {
    redirect("/settings");
  }

  const [groups, calendars] = await Promise.all([
    db.select().from(employeeGroups).orderBy(employeeGroups.name),
    db.select().from(holidayCalendars).orderBy(holidayCalendars.name),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">New Time Off Policy</h1>
        <p className="text-muted-foreground">
          Create a regional policy. Leave rates empty until People Ops confirms them.
        </p>
      </div>

      <TimeOffPolicyForm groups={groups} calendars={calendars} />
    </div>
  );
}
