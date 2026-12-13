import {
  accrualAmount,
  accrualPeriodKey,
} from "@/lib/time-off-accrual-period";

export type WaitingPeriodInput = {
  hireDate: string | null | undefined;
  waitingPeriodDays: number | null | undefined;
  asOf: Date;
};

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseUtcDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

/** Inclusive eligibility date: hire date + waitingPeriodDays. */
export function waitingPeriodEndDate(
  hireDate: string,
  waitingPeriodDays: number
): string | null {
  const hire = parseUtcDateOnly(hireDate);
  if (!hire || !Number.isFinite(waitingPeriodDays) || waitingPeriodDays < 0) {
    return null;
  }
  return utcDateKey(addUtcDays(hire, waitingPeriodDays));
}

export function isWaitingPeriodComplete(input: WaitingPeriodInput): boolean {
  const days = input.waitingPeriodDays;
  if (days == null || days <= 0) return true;
  const hire = parseUtcDateOnly(input.hireDate ?? null);
  if (!hire) return false;
  const eligibleOn = addUtcDays(hire, days);
  const asOf = parseUtcDateOnly(utcDateKey(input.asOf)) ?? input.asOf;
  return asOf.getTime() >= eligibleOn.getTime();
}

function periodStartDate(period: string, key: string): Date | null {
  if (/^\d{4}-\d{2}$/.test(key)) {
    return parseUtcDateOnly(`${key}-01`);
  }
  if (/^\d{4}$/.test(key)) {
    return parseUtcDateOnly(`${key}-01-01`);
  }
  const fortnight = key.match(/^(\d{4})-F(\d{2})$/);
  if (fortnight) {
    const isoYear = Number(fortnight[1]);
    const fortnightIndex = Number(fortnight[2]);
    const week = (fortnightIndex - 1) * 2 + 1;
    // ISO week 1 is the week with Jan 4.
    const jan4 = new Date(Date.UTC(isoYear, 0, 4));
    const day = jan4.getUTCDay() || 7;
    const week1Monday = addUtcDays(jan4, 1 - day);
    return addUtcDays(week1Monday, (week - 1) * 7);
  }
  return parseUtcDateOnly(key);
}

function walkUpcomingKeys(
  period: string,
  asOf: Date,
  until: Date
): string[] {
  const currentKey = accrualPeriodKey(period, asOf);
  if (!currentKey && period !== "none") {
    return [];
  }
  const keys: string[] = [];
  const seen = new Set<string>();
  const start = parseUtcDateOnly(utcDateKey(asOf));
  const end = parseUtcDateOnly(utcDateKey(until));
  if (!start || !end || end.getTime() < start.getTime()) return [];

  const pushIfNew = (date: Date) => {
    const key = accrualPeriodKey(period, date);
    if (!key || key === currentKey || seen.has(key)) return;
    seen.add(key);
    keys.push(key);
  };

  if (period === "monthly") {
    let cursor = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)
    );
    const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cursor.getTime() <= last.getTime()) {
      pushIfNew(cursor);
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1)
      );
    }
    return keys;
  }

  if (period === "annual" || period === "per_year") {
    for (
      let year = start.getUTCFullYear() + 1;
      year <= end.getUTCFullYear();
      year++
    ) {
      pushIfNew(new Date(Date.UTC(year, 0, 1)));
    }
    return keys;
  }

  if (period === "biweekly") {
    let cursor = addUtcDays(start, 1);
    while (cursor.getTime() <= end.getTime()) {
      pushIfNew(cursor);
      cursor = addUtcDays(cursor, 7);
    }
    return keys;
  }

  return keys;
}

export function upcomingAccrualPeriodKeys(
  period: string | null | undefined,
  asOf: Date,
  until: Date
): string[] {
  if (!period || period === "none") return [];
  return walkUpcomingKeys(period, asOf, until);
}

export function applyCarryover(
  balance: number,
  maxCarryover: number | null | undefined
): { next: number; forfeited: number } {
  if (maxCarryover == null || !Number.isFinite(maxCarryover) || maxCarryover < 0) {
    return { next: balance, forfeited: 0 };
  }
  const next = Math.min(balance, maxCarryover);
  return { next: round2(next), forfeited: round2(balance - next) };
}

export type ProjectBalanceInput = {
  currentBalance: number;
  asOf: Date;
  until: Date;
  accrualRate: number | null | undefined;
  accrualPeriod: string | null | undefined;
  maxCarryover: number | null | undefined;
  maxBalance: number | null | undefined;
  waitingPeriodDays: number | null | undefined;
  hireDate: string | null | undefined;
  scheduledUsage?: number;
};

export type ProjectBalanceResult = {
  projected: number;
  accrued: number;
  forfeited: number;
  eligible: boolean;
  periods: number;
};

type ProjectionEvent =
  | { kind: "carryover"; at: Date }
  | { kind: "accrual"; at: Date; key: string };

function januaryFirstsAfter(asOf: Date, until: Date): Date[] {
  const start = parseUtcDateOnly(utcDateKey(asOf));
  const end = parseUtcDateOnly(utcDateKey(until));
  if (!start || !end) return [];
  const dates: Date[] = [];
  let year = start.getUTCFullYear() + 1;
  if (start.getUTCMonth() === 0 && start.getUTCDate() === 1) {
    year = start.getUTCFullYear();
  }
  while (year <= end.getUTCFullYear()) {
    const jan1 = new Date(Date.UTC(year, 0, 1));
    if (jan1.getTime() > start.getTime() && jan1.getTime() <= end.getTime()) {
      dates.push(jan1);
    }
    year += 1;
  }
  return dates;
}

function capBalance(value: number, maxBalance: number | null | undefined): number {
  if (maxBalance == null || !Number.isFinite(maxBalance)) return value;
  return Math.min(value, maxBalance);
}

export function projectBalance(input: ProjectBalanceInput): ProjectBalanceResult {
  const until = input.until.getTime() < input.asOf.getTime() ? input.asOf : input.until;
  const eligible = isWaitingPeriodComplete({
    hireDate: input.hireDate,
    waitingPeriodDays: input.waitingPeriodDays,
    asOf: until,
  });

  const events: ProjectionEvent[] = [];
  for (const jan1 of januaryFirstsAfter(input.asOf, until)) {
    events.push({ kind: "carryover", at: jan1 });
  }
  const keys = upcomingAccrualPeriodKeys(input.accrualPeriod, input.asOf, until);
  for (const key of keys) {
    const at = periodStartDate(input.accrualPeriod || "", key);
    if (!at) continue;
    events.push({ kind: "accrual", at, key });
  }
  events.sort((a, b) => {
    if (a.at.getTime() !== b.at.getTime()) return a.at.getTime() - b.at.getTime();
    if (a.kind === b.kind) return 0;
    return a.kind === "carryover" ? -1 : 1;
  });

  let balance = input.currentBalance;
  let accrued = 0;
  let forfeited = 0;
  const rate =
    input.accrualRate == null || !Number.isFinite(input.accrualRate)
      ? 0
      : input.accrualRate;
  const amount = accrualAmount(rate, input.accrualPeriod);

  for (const event of events) {
    if (event.kind === "carryover") {
      const applied = applyCarryover(balance, input.maxCarryover);
      forfeited = round2(forfeited + applied.forfeited);
      balance = applied.next;
      continue;
    }
    if (
      !isWaitingPeriodComplete({
        hireDate: input.hireDate,
        waitingPeriodDays: input.waitingPeriodDays,
        asOf: event.at,
      })
    ) {
      continue;
    }
    if (amount <= 0) continue;
    const next = capBalance(balance + amount, input.maxBalance);
    accrued = round2(accrued + (next - balance));
    balance = round2(next);
  }

  const usage = input.scheduledUsage && input.scheduledUsage > 0 ? input.scheduledUsage : 0;
  const projected = round2(Math.max(0, balance - usage));

  return {
    projected,
    accrued: round2(accrued),
    forfeited: round2(forfeited),
    eligible,
    periods: keys.length,
  };
}

/** Pending requests only — approved leave is already deducted from the live balance. */
export function pendingDaysOverlapping(
  requests: Array<{
    startDate: string;
    endDate: string;
    daysRequested: string | number;
    status?: string | null;
  }>,
  asOf: Date,
  until: Date
): number {
  const from = utcDateKey(asOf);
  const to = utcDateKey(until.getTime() < asOf.getTime() ? asOf : until);
  let sum = 0;
  for (const request of requests) {
    if (request.status && request.status !== "pending") continue;
    const start = String(request.startDate).slice(0, 10);
    const end = String(request.endDate).slice(0, 10);
    if (end < from || start > to) continue;
    const days = parseFloat(String(request.daysRequested));
    if (Number.isFinite(days) && days > 0) sum += days;
  }
  return round2(sum);
}
