import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getHeadcountReport } from "@/lib/reports/headcount";
import Link from "next/link";
import { TwoColumnTable } from "@/components/report-data-tables";

export default async function HeadcountReportPage() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "admin" && session.user.role !== "full_admin")) {
    redirect("/people");
  }

  const report = await getHeadcountReport();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Headcount Report</h1>
          <p className="text-muted-foreground">Active employees by department, location, and status</p>
        </div>
        <Button asChild variant="outline">
          <a href="/api/reports/export?type=headcount" download>
            Export CSV
          </a>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Active Headcount</CardTitle>
            <CardDescription>Full-time, part-time, and contractor</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{report.totalActive}</div>
            <p className="text-sm text-muted-foreground mt-1">
              {report.terminated} terminated (excluded from active total)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By Status</CardTitle>
          </CardHeader>
          <CardContent>
            <TwoColumnTable
              keyHeader="Status"
              valueHeader="Count"
              rows={report.byStatus.map((row) => ({
                id: row.employmentStatus,
                label: row.employmentStatus.replace("_", " "),
                value: String(row.count),
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>By Department</CardTitle>
        </CardHeader>
        <CardContent>
          <TwoColumnTable
            keyHeader="Department"
            valueHeader="Count"
            rows={report.byDepartment.map((row) => ({
              id: String(row.departmentId ?? "none"),
              label: row.department || "No Department",
              value: String(row.count),
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>By Location</CardTitle>
        </CardHeader>
        <CardContent>
          <TwoColumnTable
            keyHeader="Location"
            valueHeader="Count"
            rows={report.byLocation.map((row) => ({
              id: String(row.locationId ?? "none"),
              label: row.location || "No Location",
              value: String(row.count),
            }))}
          />
        </CardContent>
      </Card>

      <Button asChild variant="ghost">
        <Link href="/reports">Back to reports</Link>
      </Button>
    </div>
  );
}
