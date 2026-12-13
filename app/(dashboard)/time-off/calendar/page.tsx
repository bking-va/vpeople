import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { getWhosOut } from "@/lib/whos-out";
import { scopeWhosOutRows } from "@/lib/time-off-assignment";
import { employeeDisplayName } from "@/lib/org-chart";
import { getSessionUserPermissions } from "@/lib/permissions";
import { scopedEmployeeIds } from "@/lib/employee-scope";
import { isManagerAccessLevel } from "@/lib/authz";

function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export default async function TimeOffCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    redirect("/auth/signin");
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
    redirect("/auth/signin");
  }

  const permissions = await getSessionUserPermissions(session);
  const allowed = await scopedEmployeeIds({
    employeeId: actor.id,
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
  });

  const params = await searchParams;
  const today = new Date();
  const year = Number(params.year) || today.getFullYear();
  const month = Number.isFinite(Number(params.month))
    ? Number(params.month)
    : today.getMonth();
  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0);
  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);

  const startDate = startOfMonth.toISOString().split("T")[0];
  const endDate = endOfMonth.toISOString().split("T")[0];

  const timeOffList = scopeWhosOutRows(
    await getWhosOut(startDate, endDate),
    allowed
  );

  const dayMap = new Map<string, typeof timeOffList>();
  for (const item of timeOffList) {
    if (!item.startDate || !item.endDate) continue;
    const start = new Date(item.startDate);
    const end = new Date(item.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split("T")[0];
      if (dateKey >= startDate && dateKey <= endDate) {
        if (!dayMap.has(dateKey)) dayMap.set(dateKey, []);
        dayMap.get(dateKey)!.push(item);
      }
    }
  }

  const daysInMonth = endOfMonth.getDate();
  const firstDayOfWeek = startOfMonth.getDay();
  const isManager = isManagerAccessLevel(actor.accessLevel);
  const title = isManager ? "Team calendar" : "Who's out";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="text-muted-foreground">
            {startOfMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            {isManager ? " · your reports and anyone in your access scope" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/time-off/calendar?year=${prev.getFullYear()}&month=${prev.getMonth()}`}
            >
              Previous
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/time-off/calendar?year=${next.getFullYear()}&month=${next.getMonth()}`}
            >
              Next
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/time-off">Back to Time Off</Link>
          </Button>
        </div>
      </div>

      <Card className="sm:hidden">
        <CardHeader>
          <CardTitle>This month</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {timeOffList.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody in your scope is off this month.</p>
          ) : (
            Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const date = new Date(year, month, day);
              const dateKey = date.toISOString().split("T")[0];
              const peopleOut = dayMap.get(dateKey) || [];
              if (peopleOut.length === 0) return null;
              return (
                <div key={dateKey} className="rounded-md border p-3">
                  <p className="text-sm font-semibold">{dateKey}</p>
                  <ul className="mt-2 space-y-1">
                    {peopleOut.map((person) => (
                      <li key={`${person.requestId}-${person.employeeId}`} className="text-sm">
                        <Link href={`/people/${person.employeeId}`} className="hover:underline">
                          {employeeDisplayName({
                            firstName: person.firstName || "",
                            lastName: person.lastName || "",
                            preferredName: person.preferredName,
                          })}
                        </Link>
                        <span className="text-muted-foreground">
                          {" "}
                          · {person.policyName}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card className="hidden sm:block">
        <CardContent className="p-4 overflow-x-clip">
          <div className="grid grid-cols-7 gap-1">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="text-center font-semibold text-xs p-1">
                {day}
              </div>
            ))}

            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-16 rounded border bg-muted/40 p-1" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const date = new Date(year, month, day);
              const dateKey = date.toISOString().split("T")[0];
              const peopleOut = dayMap.get(dateKey) || [];
              const isToday = dateKey === today.toISOString().split("T")[0];

              return (
                <div
                  key={day}
                  className={`min-h-16 min-w-0 rounded border p-1 ${
                    isToday ? "border-primary bg-primary/5" : "bg-background"
                  }`}
                >
                  <div className="text-xs font-semibold mb-1">{day}</div>
                  <div className="space-y-1">
                    {peopleOut.slice(0, 3).map((person) => {
                      const name =
                        person.preferredName || person.firstName || "Teammate";
                      return (
                        <Link
                          key={`${person.requestId}-${person.employeeId}`}
                          href={`/people/${person.employeeId}`}
                          className="block min-w-0"
                        >
                          <Badge
                            variant="secondary"
                            className="text-[10px] w-full justify-start truncate"
                          >
                            {name}
                          </Badge>
                        </Link>
                      );
                    })}
                    {peopleOut.length > 3 && (
                      <div className="text-[10px] text-muted-foreground">
                        +{peopleOut.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Everyone off in {monthKey(year, month)}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {timeOffList.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No time off scheduled this month in your scope
              </p>
            ) : (
              timeOffList.map((item) => (
                <div
                  key={item.requestId}
                  className="flex flex-col gap-1 rounded border p-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/people/${item.employeeId}`}
                      className="font-medium hover:underline break-words"
                    >
                      {employeeDisplayName({
                        firstName: item.firstName || "",
                        lastName: item.lastName || "",
                        preferredName: item.preferredName,
                      })}
                    </Link>
                    <p className="text-sm text-muted-foreground">{item.policyName}</p>
                  </div>
                  <div className="text-sm sm:text-right">
                    <div>
                      {item.startDate} to {item.endDate}
                    </div>
                    <div className="text-muted-foreground">{item.daysRequested} days</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
