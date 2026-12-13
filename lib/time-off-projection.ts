import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  employees,
  timeOffBalances,
  timeOffPolicies,
  timeOffRequests,
} from "@/lib/db/schema";
import {
  projectBalance,
  type ProjectBalanceResult,
} from "@/lib/time-off-policy-math";
import type { ProjectableBalance } from "@/lib/time-off-balance-types";

export type { ProjectableBalance };

function parseNullableNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function loadProjectableBalances(
  employeeId: number
): Promise<ProjectableBalance[]> {
  const [employee] = await db
    .select({ hireDate: employees.hireDate })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!employee) return [];

  const rows = await db
    .select({
      balanceId: timeOffBalances.id,
      policyId: timeOffPolicies.id,
      policyName: timeOffPolicies.name,
      policyType: timeOffPolicies.policyType,
      country: timeOffPolicies.country,
      currentBalance: timeOffBalances.balance,
      accrualRate: timeOffPolicies.accrualRate,
      accrualPeriod: timeOffPolicies.accrualPeriod,
      maxCarryover: timeOffPolicies.maxCarryover,
      maxBalance: timeOffPolicies.maxBalance,
      waitingPeriodDays: timeOffPolicies.waitingPeriodDays,
      holidayCalendarId: timeOffPolicies.holidayCalendarId,
    })
    .from(timeOffBalances)
    .innerJoin(timeOffPolicies, eq(timeOffBalances.policyId, timeOffPolicies.id))
    .where(eq(timeOffBalances.employeeId, employeeId));

  const policyIds = rows.map((row) => row.policyId);
  const requests =
    policyIds.length === 0
      ? []
      : await db
          .select({
            policyId: timeOffRequests.policyId,
            startDate: timeOffRequests.startDate,
            endDate: timeOffRequests.endDate,
            daysRequested: timeOffRequests.daysRequested,
            status: timeOffRequests.status,
          })
          .from(timeOffRequests)
          .where(
            and(
              eq(timeOffRequests.employeeId, employeeId),
              inArray(timeOffRequests.policyId, policyIds)
            )
          );

  return rows.map((row) => ({
    balanceId: row.balanceId,
    policyId: row.policyId,
    policyName: row.policyName,
    policyType: row.policyType,
    country: row.country,
    currentBalance: parseFloat(row.currentBalance || "0") || 0,
    accrualRate: parseNullableNumber(row.accrualRate),
    accrualPeriod: row.accrualPeriod,
    maxCarryover: parseNullableNumber(row.maxCarryover),
    maxBalance: parseNullableNumber(row.maxBalance),
    waitingPeriodDays: row.waitingPeriodDays,
    hireDate: employee.hireDate,
    holidayCalendarId: row.holidayCalendarId,
    pendingRequests: requests
      .filter((request) => request.policyId === row.policyId)
      .map((request) => ({
        startDate: String(request.startDate).slice(0, 10),
        endDate: String(request.endDate).slice(0, 10),
        daysRequested: String(request.daysRequested),
        status: request.status,
      })),
  }));
}

export function projectLoadedBalance(
  balance: ProjectableBalance,
  until: Date,
  asOf: Date = new Date()
): ProjectBalanceResult {
  return projectBalance({
    currentBalance: balance.currentBalance,
    asOf,
    until,
    accrualRate: balance.accrualRate,
    accrualPeriod: balance.accrualPeriod,
    maxCarryover: balance.maxCarryover,
    maxBalance: balance.maxBalance,
    waitingPeriodDays: balance.waitingPeriodDays,
    hireDate: balance.hireDate,
    usageEvents: balance.pendingRequests
      .filter((request) => !request.status || request.status === "pending")
      .filter((request) => {
        const start = request.startDate.slice(0, 10);
        const end = request.endDate.slice(0, 10);
        const from = asOf.toISOString().slice(0, 10);
        const to = until.toISOString().slice(0, 10);
        return end >= from && start <= to;
      })
      .map((request) => ({
        at: new Date(`${request.startDate.slice(0, 10)}T00:00:00Z`),
        days: parseFloat(request.daysRequested) || 0,
      })),
  });
}
