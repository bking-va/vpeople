const DAY_MS = 24 * 60 * 60 * 1000;

export function toIsoDate(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function addUtcDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day + days);
  return new Date(utc).toISOString().slice(0, 10);
}

export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isOnOrAfter(isoDate: string, start: string): boolean {
  return isoDate >= start;
}

export function isOnOrBefore(isoDate: string, end: string): boolean {
  return isoDate <= end;
}

/** Inclusive window of the last `days` calendar days, including today. */
export function isWithinLastDays(isoDate: string | null | undefined, today: string, days: number): boolean {
  if (!isoDate) return false;
  const start = addUtcDays(today, -(days - 1));
  return isOnOrAfter(isoDate, start) && isOnOrBefore(isoDate, today);
}

/** Inclusive window of today through today + days. */
export function isWithinNextDays(isoDate: string | null | undefined, today: string, days: number): boolean {
  if (!isoDate) return false;
  const end = addUtcDays(today, days);
  return isOnOrAfter(isoDate, today) && isOnOrBefore(isoDate, end);
}

export function isOlderThanHours(
  timestamp: Date | string | null | undefined,
  now: Date,
  hours: number
): boolean {
  if (!timestamp) return false;
  const then = typeof timestamp === "string" ? new Date(timestamp) : timestamp;
  if (Number.isNaN(then.getTime())) return false;
  return now.getTime() - then.getTime() >= hours * 60 * 60 * 1000;
}

export function isOverdueOn(dueDate: string | null | undefined, today: string): boolean {
  return Boolean(dueDate && dueDate < today);
}

export { DAY_MS };
