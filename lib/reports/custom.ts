import { db } from "@/lib/db";
import {
  employees,
  departments,
  locations,
  divisions,
  compensationHistory,
} from "@/lib/db/schema";
import { and, eq, gte, lte, or, inArray, ilike, sql, type SQL } from "drizzle-orm";
import { FX_SOURCE, usdEquivalentForVisiblePay } from "@/lib/fx";
import { getLatestFxRates } from "@/lib/fx-rates";
import {
  COMPENSATION_REPORT_FIELDS,
  latestPayByEmployee,
  visibleCustomReportFields,
} from "@/lib/pay-usd";
import {
  filterRowsByEmployeeScope,
  redactReportEmail,
  scopedEmployeeIds,
  type EmployeeScopeViewer,
} from "@/lib/employee-scope";
import { isVendastaWorkEmail, VENDASTA_WORK_EMAIL_DOMAIN } from "@/lib/authz";

export const CUSTOM_REPORT_FIELDS = [
  "employeeNumber",
  "firstName",
  "lastName",
  "email",
  "jobTitle",
  "department",
  "division",
  "location",
  "hireDate",
  "employmentStatus",
  "workPhone",
  "mobilePhone",
] as const;

export const ALL_CUSTOM_REPORT_FIELDS = [
  ...CUSTOM_REPORT_FIELDS,
  ...COMPENSATION_REPORT_FIELDS,
] as const;

export type CustomReportField = (typeof ALL_CUSTOM_REPORT_FIELDS)[number];

/** Email search uses the same visibility as returned values. */
export function emailMatchesReportSearch(opts: {
  email: string | null | undefined;
  search: string;
  isSelf: boolean;
  canViewSensitivePersonalInfo: boolean;
}): boolean {
  if (!opts.email) return false;
  const needle = opts.search.trim().toLowerCase();
  if (!needle) return false;
  if (!opts.email.toLowerCase().includes(needle)) return false;
  if (opts.canViewSensitivePersonalInfo || opts.isSelf) return true;
  return isVendastaWorkEmail(opts.email);
}

function emailSearchCondition(search: string, viewer: EmployeeScopeViewer): SQL {
  const pattern = `%${search}%`;
  if (viewer.canViewSensitivePersonalInfo) {
    return ilike(employees.email, pattern);
  }
  return or(
    and(
      ilike(employees.email, pattern),
      sql`lower(split_part(${employees.email}, '@', 2)) = ${VENDASTA_WORK_EMAIL_DOMAIN}`
    ),
    and(eq(employees.id, viewer.employeeId), ilike(employees.email, pattern))
  )!;
}

export type CustomReportFilters = {
  departmentId?: number | null;
  locationId?: number | null;
  employmentStatus?: string | null;
  hireDateFrom?: string | null;
  hireDateTo?: string | null;
  search?: string | null;
};

export async function runCustomEmployeeReport(opts: {
  fields: string[];
  groupBy?: string | null;
  filters?: CustomReportFilters;
  viewer: EmployeeScopeViewer;
  showUsd?: boolean;
}) {
  const allowed = await scopedEmployeeIds(opts.viewer);
  const conditions: SQL[] = [];

  if (opts.filters?.departmentId) {
    conditions.push(eq(employees.departmentId, opts.filters.departmentId));
  }
  if (opts.filters?.locationId) {
    conditions.push(eq(employees.locationId, opts.filters.locationId));
  }
  if (opts.filters?.employmentStatus && opts.filters.employmentStatus !== "all") {
    conditions.push(eq(employees.employmentStatus, opts.filters.employmentStatus as any));
  }
  if (opts.filters?.hireDateFrom) {
    conditions.push(gte(employees.hireDate, opts.filters.hireDateFrom));
  }
  if (opts.filters?.hireDateTo) {
    conditions.push(lte(employees.hireDate, opts.filters.hireDateTo));
  }
  if (opts.filters?.search) {
    const term = opts.filters.search.trim();
    const q = `%${term}%`;
    conditions.push(
      or(
        ilike(employees.firstName, q),
        ilike(employees.lastName, q),
        emailSearchCondition(term, opts.viewer),
        ilike(employees.jobTitle, q),
        ilike(employees.employeeNumber, q)
      )!
    );
  }

  if (allowed !== "all") {
    const ids = Array.from(allowed);
    if (ids.length === 0) {
      return { rows: [], count: 0, fxRateDate: null, fxSource: null };
    }
    conditions.push(inArray(employees.id, ids));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const allEmployees = await db
    .select()
    .from(employees)
    .where(whereClause);

  const scoped = filterRowsByEmployeeScope(allEmployees, allowed);

  const depts = await db.select().from(departments);
  const locs = await db.select().from(locations);
  const divs = await db.select().from(divisions);
  const deptMap = new Map(depts.map((d) => [d.id, d.name]));
  const locMap = new Map(locs.map((l) => [l.id, l.name]));
  const divMap = new Map(divs.map((d) => [d.id, d.name]));

  const allowedFields = visibleCustomReportFields(
    ALL_CUSTOM_REPORT_FIELDS as unknown as string[],
    Boolean(opts.viewer.canViewCompensation)
  );
  const requested = opts.fields.filter((f) => allowedFields.includes(f));
  const fields = requested.length > 0 ? requested : [...CUSTOM_REPORT_FIELDS];
  const wantsPay = fields.some((field) =>
    COMPENSATION_REPORT_FIELDS.includes(field as (typeof COMPENSATION_REPORT_FIELDS)[number])
  );

  let payByEmployee = new Map<
    number,
    { payRate: string | null; currency: string | null }
  >();
  let fxRateDate: string | null = null;
  let fxSource: string | null = null;
  const rates = wantsPay && opts.viewer.canViewCompensation ? await getLatestFxRates() : new Map();
  if (wantsPay && opts.viewer.canViewCompensation && scoped.length > 0) {
    const payRows = await db
      .select({
        id: compensationHistory.id,
        employeeId: compensationHistory.employeeId,
        payRate: compensationHistory.payRate,
        currency: compensationHistory.currency,
        effectiveDate: compensationHistory.effectiveDate,
      })
      .from(compensationHistory)
      .where(
        inArray(
          compensationHistory.employeeId,
          scoped.map((emp) => emp.id)
        )
      );
    const latest = latestPayByEmployee(payRows);
    payByEmployee = new Map(
      [...latest.entries()].map(([id, row]) => [
        id,
        { payRate: row.payRate, currency: row.currency },
      ])
    );
    const usd = rates.get("USD");
    fxRateDate = usd?.rateDate ?? null;
    fxSource = usd?.source ?? FX_SOURCE;
  }

  const enriched = scoped.map((emp) => {
    const row: Record<string, unknown> = {
      id: emp.id,
      employeeNumber: emp.employeeNumber,
      firstName: emp.firstName,
      lastName: emp.lastName,
      email: redactReportEmail(emp.email, {
        employeeId: emp.id,
        viewerId: opts.viewer.employeeId,
        canViewSensitivePersonalInfo: Boolean(opts.viewer.canViewSensitivePersonalInfo),
      }),
      jobTitle: emp.jobTitle,
      department: emp.departmentId ? deptMap.get(emp.departmentId) : null,
      division: emp.divisionId ? divMap.get(emp.divisionId) : null,
      location: emp.locationId ? locMap.get(emp.locationId) : null,
      hireDate: emp.hireDate,
      employmentStatus: emp.employmentStatus,
      workPhone: emp.workPhone,
      mobilePhone: emp.mobilePhone,
    };
    if (opts.viewer.canViewCompensation) {
      const pay = payByEmployee.get(emp.id);
      row.payRate = pay?.payRate ?? null;
      row.payCurrency = pay?.currency ?? null;
      const usd = usdEquivalentForVisiblePay({
        visible: true,
        amount: pay?.payRate,
        currency: pay?.currency,
        rates,
      });
      row.payRateUsd = opts.showUsd && usd ? usd.amountUsd : null;
    }
    const filtered: Record<string, unknown> = {};
    for (const field of fields) {
      filtered[field] = row[field] ?? null;
    }
    return filtered;
  });

  const groupBy = opts.groupBy && opts.groupBy !== "none" ? opts.groupBy : null;
  if (!groupBy) {
    return {
      rows: enriched,
      count: enriched.length,
      fxRateDate,
      fxSource,
    };
  }

  const grouped: Record<string, Record<string, unknown>[]> = {};
  for (const row of enriched) {
    const key = String(row[groupBy] || "Unassigned");
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(row);
  }

  const result = Object.entries(grouped).flatMap(([group, items]) => [
    { _group: group, _groupCount: items.length },
    ...items,
  ]);

  return { rows: result, count: enriched.length, fxRateDate, fxSource };
}

export function parseReportFilters(searchParams: URLSearchParams): CustomReportFilters {
  const departmentId = searchParams.get("departmentId");
  const locationId = searchParams.get("locationId");
  return {
    departmentId: departmentId ? Number(departmentId) : null,
    locationId: locationId ? Number(locationId) : null,
    employmentStatus: searchParams.get("employmentStatus"),
    hireDateFrom: searchParams.get("hireDateFrom"),
    hireDateTo: searchParams.get("hireDateTo"),
    search: searchParams.get("search"),
  };
}
