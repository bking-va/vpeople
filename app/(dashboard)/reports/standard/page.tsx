import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  getAdditionsTerminations,
  getYearsOfService,
  getTimeOffBalanceReport,
  getTimeOffUsedReport,
  getLastPayChangeReport,
  getBirthdaysReport,
  getAgeGenderReport,
  getJobHistoryReport,
  getEmploymentStatusHistoryReport,
  getPeopleWithoutRaise,
  getPayByTitleReport,
  getPayByDepartmentReport,
  getPayByLocationReport,
  getSalaryHistoryReport,
  getTimeOffScheduleReport,
  type PayGroupRow,
} from "@/lib/reports/standard";
import { getSessionUserPermissions } from "@/lib/permissions";
import { formatEmploymentStatus } from "@/lib/utils/formatters";
import { FxRatesFootnote, PayAmount } from "@/components/pay-amount";
import { getLatestFxRates } from "@/lib/fx-rates";
import { PayGroupTable, TwoColumnTable } from "@/components/report-data-tables";

export default async function StandardReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "admin" && session.user.role !== "full_admin")) {
    redirect("/people");
  }

  const { type = "additions" } = await searchParams;
  const year = new Date().getUTCFullYear();
  const permissions = await getSessionUserPermissions(session);
  const canViewPay = Boolean(permissions?.canViewCompensation);
  const payReport =
    type === "last-pay-change" ||
    type === "no-raise" ||
    type === "pay-by-title" ||
    type === "pay-by-department" ||
    type === "pay-by-location" ||
    type === "salary-history";
  const fxRates = canViewPay && payReport ? await getLatestFxRates() : new Map();

  let title = "Standard Report";
  let body: ReactNode = null;

  if (type === "additions") {
    title = "Additions / Terminations";
    const data = await getAdditionsTerminations(year);
    body = (
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>New hires {year}</CardTitle>
            <CardDescription>{data.additions.length}</CardDescription>
          </CardHeader>
          <CardContent>
            <TwoColumnTable
              keyHeader="Name"
              valueHeader="Hire date"
              rows={data.additions.map((row) => ({
                id: String(row.id),
                label: `${row.firstName} ${row.lastName}`,
                href: `/people/${row.id}`,
                value: row.hireDate || "—",
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Terminations {year}</CardTitle>
            <CardDescription>{data.terminations.length}</CardDescription>
          </CardHeader>
          <CardContent>
            <TwoColumnTable
              keyHeader="Name"
              valueHeader="Termination date"
              rows={data.terminations.map((row) => ({
                id: String(row.id),
                label: `${row.firstName} ${row.lastName}`,
                href: `/people/${row.id}`,
                value: row.terminationDate || "—",
              }))}
            />
          </CardContent>
        </Card>
      </div>
    );
  } else if (type === "years-of-service") {
    title = "Years of Service";
    const rows = await getYearsOfService();
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Name"
            valueHeader="Tenure"
            rows={rows.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName}`,
              href: `/people/${row.id}`,
              value: `${row.yearsOfService} years`,
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "time-off-balances") {
    title = "Time Off Balances";
    const rows = await getTimeOffBalanceReport();
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Person / policy"
            valueHeader="Balance"
            rows={rows.map((row, idx) => ({
              id: `${row.employeeId}-${idx}`,
              label: `${row.firstName} ${row.lastName} · ${row.policy}`,
              value: parseFloat(row.balance).toFixed(1),
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "time-off-used") {
    title = "Time Off Used";
    const rows = await getTimeOffUsedReport(year);
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Person / policy"
            valueHeader="Used"
            rows={rows.map((row, idx) => ({
              id: `${row.employeeId}-${idx}`,
              label: `${row.firstName} ${row.lastName} · ${row.policy}`,
              value: `${row.daysUsed} days (${row.startDate})`,
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "last-pay-change") {
    title = "Last Pay Change";
    const rows = canViewPay ? await getLastPayChangeReport() : [];
    body = (
      <Card>
        <CardContent className="pt-6 space-y-2">
          {!canViewPay ? (
            <p className="text-sm text-muted-foreground">Compensation permission required</p>
          ) : (
            <>
              <TwoColumnTable
                keyHeader="Name"
                valueHeader="Pay"
                rows={rows.map((row) => ({
                  id: String(row.employeeId),
                  label: `${row.firstName} ${row.lastName}`,
                  href: `/people/${row.employeeId}`,
                  valueNode: (
                    <>
                      <PayAmount
                        amount={row.payRate}
                        currency={row.currency}
                        visible={canViewPay}
                        rates={fxRates}
                      />{" "}
                      · {row.effectiveDate}
                    </>
                  ),
                }))}
              />
              <FxRatesFootnote rates={fxRates} />
            </>
          )}
        </CardContent>
      </Card>
    );
  } else if (type === "birthdays") {
    title = "Birthdays";
    const rows = await getBirthdaysReport();
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Name"
            valueHeader="Birth date"
            rows={rows.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName}`,
              value: row.birthDate || "—",
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "age-gender") {
    title = "Age / Gender Profile";
    const data = await getAgeGenderReport();
    body = (
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Gender</CardTitle>
          </CardHeader>
          <CardContent>
            <TwoColumnTable
              keyHeader="Gender"
              valueHeader="Count"
              rows={data.byGender.map((row) => ({
                id: row.gender,
                label: row.gender,
                value: String(row.count),
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Age bands</CardTitle>
          </CardHeader>
          <CardContent>
            <TwoColumnTable
              keyHeader="Band"
              valueHeader="Count"
              rows={data.byAgeBand.map((row) => ({
                id: row.band,
                label: row.band,
                value: String(row.count),
              }))}
            />
          </CardContent>
        </Card>
      </div>
    );
  } else if (type === "job-history") {
    title = "Job History";
    const rows = await getJobHistoryReport();
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Person / title"
            valueHeader="Effective"
            rows={rows.map((row, idx) => ({
              id: `${row.employeeId}-${idx}`,
              label: `${row.firstName} ${row.lastName} · ${row.jobTitle || "—"}`,
              value: row.effectiveDate,
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "no-raise") {
    title = "People without a raise in 12+ months";
    const rows = await getPeopleWithoutRaise();
    body = (
      <Card>
        <CardContent className="pt-6 space-y-2">
          <TwoColumnTable
            keyHeader="Name"
            valueHeader="Last raise"
            emptyMessage="Everyone has a raise in the last 12 months"
            rows={rows.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName}`,
              href: `/people/${row.id}`,
              valueNode: (
                <>
                  {row.lastRaiseDate || "no raise on file"}
                  {canViewPay && row.lastPayRate ? (
                    <>
                      {" · "}
                      <PayAmount
                        amount={row.lastPayRate}
                        currency={row.lastCurrency}
                        visible={canViewPay}
                        rates={fxRates}
                      />
                    </>
                  ) : null}
                </>
              ),
            }))}
          />
          {canViewPay && rows.length > 0 ? <FxRatesFootnote rates={fxRates} /> : null}
        </CardContent>
      </Card>
    );
  } else if (type === "employment-status") {
    title = "Employment Status History";
    const rows = await getEmploymentStatusHistoryReport({
      viewerId: session.user.employeeId ?? undefined,
      canViewSensitivePersonalInfo: Boolean(permissions?.canViewSensitivePersonalInfo),
    });
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Name"
            valueHeader="Status"
            emptyMessage="No status history recorded yet"
            rows={rows.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName}`,
              href: `/people/${row.employeeId}`,
              value: `${formatEmploymentStatus(row.employmentStatus)} · ${row.effectiveDate}`,
            }))}
          />
        </CardContent>
      </Card>
    );
  } else if (type === "pay-by-title" || type === "pay-by-department" || type === "pay-by-location") {
    title =
      type === "pay-by-title"
        ? "Pay by Title"
        : type === "pay-by-department"
          ? "Pay by Department"
          : "Pay by Location";
    const rows: PayGroupRow[] = !canViewPay
      ? []
      : type === "pay-by-title"
        ? await getPayByTitleReport({ canViewCompensation: canViewPay })
        : type === "pay-by-department"
          ? await getPayByDepartmentReport({ canViewCompensation: canViewPay })
          : await getPayByLocationReport({ canViewCompensation: canViewPay });
    body = (
      <Card>
        <CardContent className="pt-6 space-y-2">
          {!canViewPay ? (
            <p className="text-sm text-muted-foreground">Compensation permission required</p>
          ) : (
            <PayGroupTable rows={rows} rates={fxRates} visible={canViewPay} />
          )}
        </CardContent>
      </Card>
    );
  } else if (type === "salary-history") {
    title = "Salary History";
    const rows = await getSalaryHistoryReport({
      canViewCompensation: canViewPay,
    });
    body = (
      <Card>
        <CardContent className="pt-6 space-y-2">
          {!canViewPay ? (
            <p className="text-sm text-muted-foreground">Compensation permission required</p>
          ) : (
            <>
              <TwoColumnTable
                keyHeader="Name"
                valueHeader="Pay"
                rows={rows.map((row) => ({
                  id: String(row.id),
                  label: `${row.firstName} ${row.lastName}`,
                  href: `/people/${row.employeeId}`,
                  valueNode: (
                    <>
                      <PayAmount
                        amount={row.payRate}
                        currency={row.currency || "CAD"}
                        visible={canViewPay}
                        rates={fxRates}
                      />{" "}
                      · {row.effectiveDate}
                    </>
                  ),
                }))}
              />
              <FxRatesFootnote rates={fxRates} />
            </>
          )}
        </CardContent>
      </Card>
    );
  } else if (type === "time-off-schedule") {
    title = "Time Off Schedule";
    const rows = await getTimeOffScheduleReport(year);
    body = (
      <Card>
        <CardContent className="pt-6">
          <TwoColumnTable
            keyHeader="Person / policy"
            valueHeader="Schedule"
            emptyMessage="No scheduled time off this year"
            rows={rows.map((row) => ({
              id: String(row.id),
              label: `${row.firstName} ${row.lastName} · ${row.policy || "Time off"}`,
              value: `${row.startDate} – ${row.endDate} · ${row.daysRequested}d · ${row.status}`,
            }))}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      </div>
      {body}
      <Button asChild variant="ghost">
        <Link href="/reports">Back to reports</Link>
      </Button>
    </div>
  );
}
