import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getSessionUserPermissions } from "@/lib/permissions";
import {
  getPeopleByMonthReport,
  getTimeOffLiabilityReport,
} from "@/lib/reports/library";
import { getHeadcountReport } from "@/lib/reports/headcount";
import { getTurnoverReport } from "@/lib/reports/turnover";
import { getAdditionsTerminations } from "@/lib/reports/standard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function ReportsLibraryPage() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "admin" && session.user.role !== "full_admin")) {
    redirect("/people");
  }
  const permissions = await getSessionUserPermissions(session);
  const canViewPay = Boolean(permissions.canViewCompensation);
  const year = new Date().getUTCFullYear();

  const [headcount, peopleByMonth, turnover, additions, liability] = await Promise.all([
    getHeadcountReport(),
    getPeopleByMonthReport(),
    getTurnoverReport(),
    getAdditionsTerminations(year),
    getTimeOffLiabilityReport({ includePay: canViewPay }),
  ]);

  const liabilityDays = liability.reduce((sum, row) => sum + row.days, 0);
  const liabilityAmount = canViewPay
    ? liability.reduce((sum, row) => sum + (row.liability ?? 0), 0)
    : null;

  const reports = [
    {
      title: "Headcount",
      description: `${headcount.totalActive} active`,
      href: "/reports/headcount",
      csv: "/api/reports/export?type=headcount",
    },
    {
      title: "People By Month",
      description: "Headcount, hires, and terminations for the last 12 months",
      href: "#people-by-month",
      csv: "/api/reports/export?type=people-by-month",
    },
    {
      title: "New hires",
      description: `${additions.additions.length} this year`,
      href: "/reports/standard?type=additions",
      csv: "/api/reports/export?type=new-hires",
    },
    {
      title: "Terminations / turnover",
      description: `${turnover.terminations} terminations in 12 months`,
      href: "/reports/turnover",
      csv: "/api/reports/export?type=turnover",
    },
    {
      title: "Time-off balances / liability",
      description: canViewPay
        ? `${liabilityDays.toFixed(1)} days`
        : `${liabilityDays.toFixed(1)} days (amounts hidden)`,
      href: "/reports/standard?type=time-off-balances",
      csv: "/api/reports/export?type=time-off-liability",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports library</h1>
        <p className="text-muted-foreground">
          Headcount, People By Month, new hires, turnover, and time-off liability with CSV export.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {reports.map((report) => (
          <Card key={report.title}>
            <CardHeader>
              <CardTitle>{report.title}</CardTitle>
              <CardDescription>{report.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={report.href}>Open</Link>
              </Button>
              <Button asChild>
                <a href={report.csv}>Export CSV</a>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card id="people-by-month">
        <CardHeader>
          <CardTitle>People By Month</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {peopleByMonth.map((row) => (
            <div key={row.month} className="flex justify-between text-sm">
              <span>{row.month}</span>
              <span className="text-muted-foreground">
                {row.headcount} headcount · {row.hires} hired · {row.terminations} left
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {canViewPay && liabilityAmount != null ? (
        <p className="text-xs text-muted-foreground">
          Time-off liability uses the latest pay row / 260 working days (or hourly × 8).
        </p>
      ) : null}
    </div>
  );
}
