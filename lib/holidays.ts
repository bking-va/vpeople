import { eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { holidays } from "@/lib/db/schema";
import type { HolidayDate } from "@/lib/calendar-days";

export async function loadCompanyHolidays(
  executor: { select: typeof db.select } = db
): Promise<HolidayDate[]> {
  const rows = await executor
    .select({
      date: holidays.date,
      isRecurring: holidays.isRecurring,
    })
    .from(holidays)
    .where(isNull(holidays.calendarId));
  return rows.map((row) => ({
    date: String(row.date).slice(0, 10),
    isRecurring: row.isRecurring,
  }));
}

export async function loadHolidaysForCalendar(
  calendarId: number | null | undefined,
  executor: { select: typeof db.select } = db
): Promise<HolidayDate[]> {
  if (calendarId == null) {
    return loadCompanyHolidays(executor);
  }
  const rows = await executor
    .select({
      date: holidays.date,
      isRecurring: holidays.isRecurring,
    })
    .from(holidays)
    .where(eq(holidays.calendarId, calendarId));
  return rows.map((row) => ({
    date: String(row.date).slice(0, 10),
    isRecurring: row.isRecurring,
  }));
}
