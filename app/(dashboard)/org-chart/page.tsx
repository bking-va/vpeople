import { db } from "@/lib/db";
import { employees, departments, locations, divisions } from "@/lib/db/schema";
import { eq, not } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { visibleDirectoryEmail } from "@/lib/authz";
import { OrgChartExplorer } from "@/components/org-chart-filters";

export default async function OrgChartPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/auth/signin");
  }

  const rows = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      jobTitle: employees.jobTitle,
      email: employees.email,
      managerId: employees.managerId,
      employmentStatus: employees.employmentStatus,
      departmentId: employees.departmentId,
      locationId: employees.locationId,
      divisionId: employees.divisionId,
    })
    .from(employees)
    .where(not(eq(employees.employmentStatus, "terminated")));

  const people = rows.map((emp) => ({
    ...emp,
    email:
      visibleDirectoryEmail(emp.email, {
        isSelf: emp.id === session.user.employeeId,
      }) || "",
  }));
  const [depts, locs, divs] = await Promise.all([
    db.select({ id: departments.id, name: departments.name }).from(departments),
    db.select({ id: locations.id, name: locations.name }).from(locations),
    db.select({ id: divisions.id, name: divisions.name }).from(divisions),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Organization Chart</h1>
        <p className="text-muted-foreground">Company reporting structure</p>
      </div>

      <OrgChartExplorer
        people={people}
        departments={depts}
        locations={locs}
        divisions={divs}
      />
    </div>
  );
}
