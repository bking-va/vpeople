import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employees, departments, locations, peopleViews, compensationHistory } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { getLatestFxRates } from "@/lib/fx-rates";
import { latestPayByEmployee } from "@/lib/pay-usd";
import { FX_SOURCE, usdEquivalentForVisiblePay } from "@/lib/fx";
import { formatCurrency } from "@/lib/utils";
import { PeopleDirectoryTable } from "@/components/people-directory-table";
import { visibleDirectoryEmail } from "@/lib/authz";
import { getSessionUserPermissions } from "@/lib/permissions";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";

export default async function PeopleDirectoryPage() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    redirect("/auth/signin");
  }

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
      email: employees.email,
      workPhone: employees.workPhone,
      jobTitle: employees.jobTitle,
      employmentStatus: employees.employmentStatus,
      departmentId: employees.departmentId,
      locationId: employees.locationId,
      hireDate: employees.hireDate,
    })
    .from(employees)
    .where(eq(employees.employmentStatus, "full_time"));

  const depts = await db.select().from(departments);
  const locs = await db.select().from(locations);

  const deptMap = new Map(depts.map((d) => [d.id, d.name]));
  const locMap = new Map(locs.map((l) => [l.id, l.name]));
  const canViewPay = Boolean(permissions.canViewCompensation);
  const rates = canViewPay ? await getLatestFxRates() : new Map();
  const usdRate = rates.get("USD");

  const scopedEmployees = allEmployees.filter((emp) => employeeInScope(emp.id, allowed));
  let payByEmployee = new Map<number, { payRate: string | null; currency: string | null }>();
  if (canViewPay && scopedEmployees.length > 0) {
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
          scopedEmployees.map((emp) => emp.id)
        )
      );
    payByEmployee = new Map(
      [...latestPayByEmployee(payRows).entries()].map(([id, row]) => [
        id,
        { payRate: row.payRate, currency: row.currency },
      ])
    );
  }

  const enrichedEmployees = scopedEmployees.map((emp) => ({
    id: emp.id,
    employeeNumber: emp.employeeNumber,
    name: `${emp.firstName} ${emp.lastName}`,
    email: visibleDirectoryEmail(emp.email, { isSelf: emp.id === employee.id }) || "",
    jobTitle: emp.jobTitle,
    department: emp.departmentId ? deptMap.get(emp.departmentId) : null,
    location: emp.locationId ? locMap.get(emp.locationId) : null,
    hireDate: emp.hireDate,
    workPhone: emp.workPhone,
    payDisplay: (() => {
      if (!canViewPay) return null;
      const pay = payByEmployee.get(emp.id);
      if (!pay?.payRate) return null;
      return formatCurrency(pay.payRate, pay.currency || "CAD");
    })(),
    payUsdDisplay: (() => {
      if (!canViewPay) return null;
      const pay = payByEmployee.get(emp.id);
      const usd = usdEquivalentForVisiblePay({
        visible: true,
        amount: pay?.payRate,
        currency: pay?.currency,
        rates,
      });
      return usd ? formatCurrency(usd.amountUsd, "USD") : null;
    })(),
  }));

  return (
    <PeopleDirectoryTable
      employees={enrichedEmployees}
      views={views}
      canViewPay={canViewPay}
      fxRateDate={usdRate?.rateDate ?? null}
      fxSource={usdRate?.source ?? FX_SOURCE}
    />
  );
}
