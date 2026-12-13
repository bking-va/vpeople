import Link from "next/link";
import { db } from "@/lib/db";
import { employees, departments, locations, peopleViews } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mail, Phone, MapPin, Users, Table2, Download } from "lucide-react";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { PeopleViewSelector } from "@/components/people-view-selector";
import { PageHeader } from "@/components/page-header";
import { isPeopleOps, visibleDirectoryEmail } from "@/lib/authz";
import { getSessionUserPermissions } from "@/lib/permissions";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    redirect("/auth/signin");
  }

  const { view: selectedViewId } = await searchParams;

  const [employee] = await db.query.employees.findMany({
    where: (employees, { eq }) => eq(employees.id, session.user.employeeId!),
    limit: 1,
  });

  if (!employee) {
    redirect("/auth/signin");
  }

  const views = await db
    .select()
    .from(peopleViews)
    .where(eq(peopleViews.userId, employee.id));

  const permissions = await getSessionUserPermissions(session);
  const allowed = await scopedEmployeeIds({
    employeeId: employee.id,
    accessLevel: employee.accessLevel,
    canManageUsers: permissions.canManageUsers,
  });

  const allEmployees = await db
    .select({
      id: employees.id,
      employeeNumber: employees.employeeNumber,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      email: employees.email,
      workPhone: employees.workPhone,
      extension: employees.extension,
      jobTitle: employees.jobTitle,
      employmentStatus: employees.employmentStatus,
      photoUrl: employees.photoUrl,
      departmentId: employees.departmentId,
      locationId: employees.locationId,
      managerId: employees.managerId,
    })
    .from(employees)
    .where(eq(employees.employmentStatus, "full_time"))
    .orderBy(employees.lastName, employees.firstName);

  const visibleEmployees = allEmployees.filter((row) => employeeInScope(row.id, allowed));

  const depts = await db.select().from(departments);
  const locs = await db.select().from(locations);

  const deptMap = new Map(depts.map((d) => [d.id, d.name]));
  const locMap = new Map(locs.map((l) => [l.id, l.name]));

  const directReportCounts = new Map<number, number>();
  for (const emp of visibleEmployees) {
    if (emp.managerId && employeeInScope(emp.managerId, allowed)) {
      directReportCounts.set(
        emp.managerId,
        (directReportCounts.get(emp.managerId) || 0) + 1
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="People Directory"
        description={`${visibleEmployees.length} active employees`}
        toolbar={<PeopleViewSelector views={views} />}
        actions={[
          ...(isPeopleOps({
            accessLevel: employee.accessLevel,
            canManageUsers: permissions.canManageUsers,
          })
            ? [
                { label: "Needs action", href: "/ops" },
                { label: "Probation", href: "/people/probation" },
                { label: "Upcoming hires", href: "/people/upcoming-hires" },
              ]
            : []),
          {
            label: "Table View",
            href: "/people/directory",
            icon: <Table2 />,
            primary: true,
          },
          {
            label: "Export",
            href: "/api/reports/export?type=employees",
            icon: <Download />,
          },
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleEmployees.map((employee) => {
          const displayName = employee.preferredName
            ? `${employee.preferredName} ${employee.lastName}`
            : `${employee.firstName} ${employee.lastName}`;

          const dept = employee.departmentId
            ? deptMap.get(employee.departmentId)
            : null;
          const location = employee.locationId
            ? locMap.get(employee.locationId)
            : null;
          const reportCount = directReportCounts.get(employee.id) || 0;

          return (
            <Link key={employee.id} href={`/people/${employee.id}`}>
              <Card className="h-full hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-lg">{displayName}</h3>
                        <p className="text-sm text-muted-foreground">
                          {employee.jobTitle || "No title"}
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {employee.employeeNumber}
                      </Badge>
                    </div>

                    <div className="space-y-2 text-sm">
                      {dept && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Users className="h-4 w-4" />
                          <span>{dept}</span>
                        </div>
                      )}
                      {location && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="h-4 w-4" />
                          <span>{location}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="h-4 w-4" />
                        <span className="truncate">
                          {visibleDirectoryEmail(employee.email, {
                            isSelf: employee.id === session.user.employeeId,
                          }) || "—"}
                        </span>
                      </div>
                      {employee.workPhone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-4 w-4" />
                          <span>
                            {employee.workPhone}
                            {employee.extension ? ` x${employee.extension}` : ""}
                          </span>
                        </div>
                      )}
                    </div>

                    {reportCount > 0 && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground">
                          {reportCount} direct report{reportCount !== 1 ? "s" : ""}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
