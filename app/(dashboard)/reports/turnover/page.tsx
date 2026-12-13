import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getTurnoverReport } from "@/lib/reports/turnover";
import Link from "next/link";
import { TwoColumnTable } from "@/components/report-data-tables";

export default async function TurnoverReportPage() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "admin" && session.user.role !== "full_admin")) {
    redirect("/people");
  }

  const report = await getTurnoverReport();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Turnover Report</h1>
          <p className="text-muted-foreground">
            {report.windowStart} to {report.windowEnd}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href="/api/reports/export?type=turnover" download>
            Export CSV
          </a>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Turnover Rate</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">{report.turnoverRate}%</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Terminations</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">{report.terminations}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Hires</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">{report.hires}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly hires vs terminations</CardTitle>
        </CardHeader>
        <CardContent>
          <TwoColumnTable
            keyHeader="Month"
            valueHeader="Hires / terms"
            rows={report.byMonth.map((row) => ({
              id: row.month,
              label: row.month,
              value: `+${row.hires} / −${row.terms}`,
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Terminations</CardTitle>
          <CardDescription>{report.terminationsDetail.length} people</CardDescription>
        </CardHeader>
        <CardContent>
          <TwoColumnTable
            keyHeader="Person"
            valueHeader="Date"
            emptyMessage="No terminations in this window"
            rows={report.terminationsDetail.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName}`,
              href: `/people/${row.id}`,
              value: row.terminationDate || "—",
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
