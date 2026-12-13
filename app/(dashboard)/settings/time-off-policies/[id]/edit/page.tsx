import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  employeeGroups,
  holidayCalendars,
  locations,
  timeOffPolicies,
  timeOffPolicyAssignments,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { TimeOffPolicyForm } from "@/components/time-off-policy-form";
import { TimeOffPolicyAssignment } from "@/components/time-off-policy-assignment";
import { loadTimeOffAdminAccess } from "@/lib/time-off-page-access";

export default async function EditTimeOffPolicyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const access = await loadTimeOffAdminAccess(session.user.employeeId);
  if (!access.allowed) {
    redirect("/settings");
  }

  const { id } = await params;
  const policyId = parseInt(id, 10);
  const [policy] = await db
    .select()
    .from(timeOffPolicies)
    .where(eq(timeOffPolicies.id, policyId))
    .limit(1);

  if (!policy) {
    redirect("/settings/time-off-policies");
  }

  const [groups, calendars, locationRows, assignments] = await Promise.all([
    db.select().from(employeeGroups).orderBy(employeeGroups.name),
    db.select().from(holidayCalendars).orderBy(holidayCalendars.name),
    db.select().from(locations).orderBy(locations.name),
    db
      .select()
      .from(timeOffPolicyAssignments)
      .where(eq(timeOffPolicyAssignments.policyId, policyId)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Edit Time Off Policy</h1>
        <p className="text-muted-foreground">Update {policy.name}</p>
      </div>

      <TimeOffPolicyForm policy={policy} groups={groups} calendars={calendars} />
      <TimeOffPolicyAssignment
        policyId={policy.id}
        locations={locationRows}
        groups={groups}
        assignments={assignments}
      />
    </div>
  );
}
