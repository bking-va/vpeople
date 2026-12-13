import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  timeOffPolicies,
  employeeGroups,
  holidayCalendars,
} from "@/lib/db/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { TimeOffPolicyList } from "@/components/time-off-policy-list";
import { RegionalTimeOffAdmin } from "@/components/regional-time-off-admin";
import { loadTimeOffAdminAccess } from "@/lib/time-off-page-access";

export default async function TimeOffPoliciesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const access = await loadTimeOffAdminAccess(session.user.employeeId);
  if (!access.allowed) {
    redirect("/settings");
  }

  const [policies, groups, calendars] = await Promise.all([
    db.select().from(timeOffPolicies).orderBy(timeOffPolicies.name),
    db.select().from(employeeGroups).orderBy(employeeGroups.name),
    db.select().from(holidayCalendars).orderBy(holidayCalendars.name),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Time Off Policies</h1>
          <p className="text-muted-foreground">
            Regional policies, groups, and holiday calendars. Accrual numbers stay empty until
            People Ops fills them in.
          </p>
        </div>
        <Link href="/settings/time-off-policies/new">
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            New Policy
          </Button>
        </Link>
      </div>

      <RegionalTimeOffAdmin groups={groups} calendars={calendars} />

      <Card>
        <CardHeader>
          <CardTitle>Active Policies</CardTitle>
          <CardDescription>
            {policies.length} {policies.length === 1 ? "policy" : "policies"} configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TimeOffPolicyList policies={policies} />
        </CardContent>
      </Card>
    </div>
  );
}
