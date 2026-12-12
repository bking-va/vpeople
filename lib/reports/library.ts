import { db } from "@/lib/db";
import {
  compensationHistory,
  employees,
  timeOffBalances,
  timeOffPolicies,
} from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { getHeadcountReport } from "@/lib/reports/headcount";
import { getTurnoverReport } from "@/lib/reports/turnover";
import { getAdditionsTerminations } from "@/lib/reports/standard";
import {
  lastTwelveMonths,
  peopleByMonthCounts,
} from "@/lib/reports/library-format";

export {
  lastTwelveMonths,
  newHiresToCsv,
  peopleByMonthCounts,
  peopleByMonthToCsv,
  timeOffLiabilityToCsv,
} from "@/lib/reports/library-format";

function latestPayByEmployee<
  T extends { employeeId: number; effectiveDate: string | null; id: number },
>(rows: T[]): Map<number, T> {
  const latest = new Map<number, T>();
  for (const row of rows) {
    const current = latest.get(row.employeeId);
    if (
      !current ||
      (row.effectiveDate || "") > (current.effectiveDate || "") ||
      ((row.effectiveDate || "") === (current.effectiveDate || "") && row.id > current.id)
    ) {
      latest.set(row.employeeId, row);
    }
  }
  return latest;
}

export async function getPeopleByMonthReport(asOf: Date = new Date()) {
  const months = lastTwelveMonths(asOf);
  const people = await db
    .select({
      hireDate: employees.hireDate,
      terminationDate: employees.terminationDate,
    })
    .from(employees);
  return peopleByMonthCounts(people, months);
}

function dailyRate(payRate: string | null, payType: string | null): number | null {
  if (payRate == null || payRate === "") return null;
  const amount = Number.parseFloat(payRate);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const type = (payType || "salary").toLowerCase();
  if (type.includes("hour")) return amount * 8;
  return amount / 260;
}

export async function getTimeOffLiabilityReport(opts: { includePay: boolean }) {
  const balances = await db
    .select({
      employeeId: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      policy: timeOffPolicies.name,
      balance: timeOffBalances.balance,
    })
    .from(timeOffBalances)
    .innerJoin(employees, eq(timeOffBalances.employeeId, employees.id))
    .innerJoin(timeOffPolicies, eq(timeOffBalances.policyId, timeOffPolicies.id))
    .where(sql`${employees.employmentStatus} <> 'terminated'`);

  let payByEmployee = new Map<
    number,
    { payRate: string | null; payType: string | null }
  >();
  if (opts.includePay && balances.length > 0) {
    const payRows = await db
      .select({
        id: compensationHistory.id,
        employeeId: compensationHistory.employeeId,
        payRate: compensationHistory.payRate,
        payType: compensationHistory.payType,
        effectiveDate: compensationHistory.effectiveDate,
      })
      .from(compensationHistory);
    payByEmployee = new Map(
      [...latestPayByEmployee(payRows).entries()].map(([id, row]) => [
        id,
        { payRate: row.payRate, payType: row.payType },
      ])
    );
  }

  return balances.map((row) => {
    const days = Number.parseFloat(String(row.balance ?? "0")) || 0;
    const pay = opts.includePay ? payByEmployee.get(row.employeeId) : null;
    const rate = opts.includePay ? dailyRate(pay?.payRate ?? null, pay?.payType ?? null) : null;
    return {
      employeeId: row.employeeId,
      name: `${row.firstName} ${row.lastName}`,
      policy: row.policy,
      days,
      dailyRate: rate,
      liability: rate != null ? Math.round(rate * days * 100) / 100 : null,
    };
  });
}

export { getHeadcountReport, getTurnoverReport, getAdditionsTerminations };
