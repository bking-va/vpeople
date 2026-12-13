import { db } from "@/lib/db";
import { timeOffRequests, employees, timeOffPolicies } from "@/lib/db/schema";
import { eq, or, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { redirect } from "next/navigation";
import { TimeOffActions } from "@/components/time-off-actions";
import { CalendarFeeds } from "@/components/calendar-feeds";
import { getSessionUserPermissions } from "@/lib/permissions";
import { isFullAdmin } from "@/lib/authz";
import { TimeOffBalanceProjector } from "@/components/time-off-balance-projector";
import { loadProjectableBalances } from "@/lib/time-off-projection";

export default async function TimeOffPage() {
  const session = await auth();

  if (!session?.user?.employeeId) {
    redirect("/people");
  }

  const employeeId = session.user.employeeId;

  const [employee] = await db
    .select()
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);

  if (!employee) {
    redirect("/people");
  }

  const directReports = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.managerId, employeeId));

  const reportIds = directReports.map((r) => r.id);

  const pendingRequests = await db
    .select({
      request: timeOffRequests,
      employee: employees,
      policy: timeOffPolicies,
    })
    .from(timeOffRequests)
    .leftJoin(employees, eq(timeOffRequests.employeeId, employees.id))
    .leftJoin(timeOffPolicies, eq(timeOffRequests.policyId, timeOffPolicies.id))
    .where(
      and(
        eq(timeOffRequests.status, "pending"),
        or(
          eq(timeOffRequests.employeeId, employeeId),
          ...(reportIds.length > 0
            ? reportIds.map((id) => eq(timeOffRequests.employeeId, id))
            : [])
        )
      )
    );

  const myRequests = await db
    .select({
      request: timeOffRequests,
      policy: timeOffPolicies,
    })
    .from(timeOffRequests)
    .leftJoin(timeOffPolicies, eq(timeOffRequests.policyId, timeOffPolicies.id))
    .where(eq(timeOffRequests.employeeId, employeeId));

  const pendingApprovals = pendingRequests.filter(
    (r) => r.request.employeeId !== employeeId
  );

  const isManager = reportIds.length > 0;
  const isAdmin = session.user.role === "full_admin" || session.user.role === "admin";
  const permissions = await getSessionUserPermissions(session);
  const canViewAllBalances =
    Boolean(permissions?.canManageUsers) || isFullAdmin(employee.accessLevel);
  const myBalances = await loadProjectableBalances(employeeId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Off"
        description="Manage time off requests and balances"
        actions={[
          {
            label: "Request Time Off",
            href: "/time-off/request",
            variant: "default",
            primary: true,
          },
          { label: isManager ? "Team calendar" : "Who's Out", href: "/time-off/calendar" },
          { label: "Holidays", href: "/time-off/holidays" },
          ...((isManager || isAdmin)
            ? [{ label: "View All Approvals", href: "/time-off/approvals" }]
            : []),
          ...(canViewAllBalances
            ? [{ label: "All Balances", href: "/time-off/balances" }]
            : []),
          {
            label: "View My Balances",
            href: `/people/${employeeId}#time-off`,
          },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>My balances</CardTitle>
        </CardHeader>
        <CardContent>
          <TimeOffBalanceProjector balances={myBalances} />
        </CardContent>
      </Card>

      {pendingApprovals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Approvals ({pendingApprovals.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingApprovals.map((item) => {
              const emp = item.employee;
              const req = item.request;
              const policy = item.policy;

              const empName = emp
                ? emp.preferredName
                  ? `${emp.preferredName} ${emp.lastName}`
                  : `${emp.firstName} ${emp.lastName}`
                : "Unknown";

              return (
                <div
                  key={req.id}
                  className="flex items-center justify-between border-b pb-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/people/${emp?.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {empName}
                      </Link>
                      <Badge variant="secondary">{policy?.name}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(req.startDate)} - {formatDate(req.endDate)} (
                      {req.daysRequested} days)
                    </p>
                    {req.notes && (
                      <p className="text-sm text-muted-foreground">{req.notes}</p>
                    )}
                  </div>
                  <TimeOffActions requestId={req.id} />
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>My Time Off Requests</CardTitle>
        </CardHeader>
        <CardContent>
          {myRequests.length > 0 ? (
            <div className="space-y-4">
              {myRequests.map((item) => {
                const req = item.request;
                const policy = item.policy;

                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between border-b pb-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">
                          {formatDate(req.startDate)} - {formatDate(req.endDate)}
                        </p>
                        <Badge variant="secondary">{policy?.name}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {req.daysRequested} days
                      </p>
                      {req.notes && (
                        <p className="text-sm text-muted-foreground">{req.notes}</p>
                      )}
                    </div>
                    <Badge
                      variant={
                        req.status === "approved"
                          ? "default"
                          : req.status === "pending"
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      {req.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground">No time off requests</p>
          )}
        </CardContent>
      </Card>

      <CalendarFeeds employeeId={employee.id} />
    </div>
  );
}
