import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employees, holidayCalendars, holidays } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { canManageTimeOffOperations } from "@/lib/authz";
import { HolidayManager } from "@/components/holiday-manager";

export default async function HolidaysPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/auth/signin");
  }

  const allHolidays = await db.select().from(holidays).orderBy(holidays.date);
  const calendars = await db.select().from(holidayCalendars).orderBy(holidayCalendars.name);

  const [actor] = session.user.employeeId
    ? await db
        .select({ accessLevel: employees.accessLevel })
        .from(employees)
        .where(eq(employees.id, session.user.employeeId))
        .limit(1)
    : [null];
  const permissions = await getSessionUserPermissions(session);
  const canManage = canManageTimeOffOperations({
    accessLevel: actor?.accessLevel,
    canManageUsers: permissions.canManageUsers,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Company Holidays</h1>
        <p className="text-muted-foreground">
          Official holidays used when counting time-off request days. Attach dates to a
          regional calendar when People Ops has created one.
        </p>
      </div>

      <HolidayManager holidays={allHolidays} calendars={calendars} canManage={canManage} />
    </div>
  );
}
