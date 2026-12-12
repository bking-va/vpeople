import { and, gte, inArray, isNotNull, lte, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { isPeopleOps } from "@/lib/authz";
import { employeeInScope, scopedEmployeeIds, type EmployeeScopeViewer } from "@/lib/employee-scope";
import { employeeDisplayName } from "@/lib/org-chart";
import {
  PROBATION_LOOKBACK_DAYS,
  UPCOMING_HIRE_DAYS,
} from "@/lib/needs-action";
import { addUtcDays, utcToday } from "@/lib/date-windows";

export type HireListRow = {
  id: number;
  name: string;
  jobTitle: string | null;
  hireDate: string | null;
  managerName: string | null;
  href: string;
};

async function managerNamesById(ids: number[]): Promise<Map<number, string>> {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
  const names = new Map<number, string>();
  if (unique.length === 0) return names;
  const rows = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(employees)
    .where(inArray(employees.id, unique));
  for (const row of rows) {
    names.set(row.id, employeeDisplayName(row));
  }
  return names;
}

export async function listProbationCheckIns(opts: {
  viewer: EmployeeScopeViewer;
  today?: string;
}): Promise<HireListRow[]> {
  if (!isPeopleOps(opts.viewer)) return [];
  const today = opts.today ?? utcToday();
  const start = addUtcDays(today, -(PROBATION_LOOKBACK_DAYS - 1));
  const allowed = await scopedEmployeeIds(opts.viewer);

  const rows = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      jobTitle: employees.jobTitle,
      hireDate: employees.hireDate,
      managerId: employees.managerId,
    })
    .from(employees)
    .where(
      and(
        isNotNull(employees.hireDate),
        isNotNull(employees.managerId),
        gte(employees.hireDate, start),
        lte(employees.hireDate, today),
        ne(employees.employmentStatus, "terminated")
      )
    )
    .orderBy(employees.hireDate);

  const managers = await managerNamesById(
    rows.map((row) => row.managerId).filter((id): id is number => id != null)
  );

  return rows
    .filter((row) => employeeInScope(row.id, allowed))
    .map((row) => ({
      id: row.id,
      name: employeeDisplayName(row),
      jobTitle: row.jobTitle,
      hireDate: row.hireDate,
      managerName: row.managerId ? managers.get(row.managerId) ?? null : null,
      href: `/people/${row.id}`,
    }));
}

export async function listUpcomingNewHires(opts: {
  viewer: EmployeeScopeViewer;
  today?: string;
}): Promise<HireListRow[]> {
  if (!isPeopleOps(opts.viewer)) return [];
  const today = opts.today ?? utcToday();
  const end = addUtcDays(today, UPCOMING_HIRE_DAYS);
  const allowed = await scopedEmployeeIds(opts.viewer);

  const rows = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      jobTitle: employees.jobTitle,
      hireDate: employees.hireDate,
    })
    .from(employees)
    .where(
      and(
        isNotNull(employees.hireDate),
        gte(employees.hireDate, today),
        lte(employees.hireDate, end)
      )
    )
    .orderBy(employees.hireDate);

  return rows
    .filter((row) => employeeInScope(row.id, allowed))
    .map((row) => ({
      id: row.id,
      name: employeeDisplayName(row),
      jobTitle: row.jobTitle,
      hireDate: row.hireDate,
      managerName: null,
      href: `/people/${row.id}`,
    }));
}
