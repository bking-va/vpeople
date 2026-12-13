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
    pushIfNew(end);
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
  usageEvents?: Array<{ at: Date; days: number }>;
};

export type ProjectBalanceResult = {
  projected: number;
  accrued: number;
  forfeited: number;
  eligible: boolean;
  periods: number;
};

type ProjectionEvent =
  | { kind: "usage"; at: Date; days: number }
  | { kind: "carryover"; at: Date }
  | { kind: "accrual"; at: Date; key: string };

const EVENT_ORDER: Record<ProjectionEvent["kind"], number> = {
  usage: 0,
  carryover: 1,
  accrual: 2,
};

function periodEndDate(period: string, key: string): Date | null {
  const start = periodStartDate(period, key);
  if (!start) return null;
  if (period === "monthly") {
    return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
  }
  if (period === "annual" || period === "per_year") {
    return new Date(Date.UTC(start.getUTCFullYear(), 11, 31));
  }
  if (period === "biweekly") {
    return addUtcDays(start, 13);
  }
  return start;
}

export function timeOffWaitingPeriodError(opts: {
  hireDate: string | null | undefined;
  waitingPeriodDays: number | null | undefined;
  startDate: string;
}): string | null {
  const asOf = parseUtcDateOnly(opts.startDate) ?? new Date(`${opts.startDate.slice(0, 10)}T00:00:00Z`);
  if (
    isWaitingPeriodComplete({
      hireDate: opts.hireDate,
      waitingPeriodDays: opts.waitingPeriodDays,
      asOf,
    })
  ) {
    return null;
  }
  return "This policy is still in its waiting period";
}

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

/** Accrual never claws back a live balance that is already above max. */
function applyAccrual(
  balance: number,
  amount: number,
  maxBalance: number | null | undefined
): { next: number; applied: number } {
  if (amount <= 0) return { next: balance, applied: 0 };
  const next = capBalance(balance + amount, maxBalance);
  const applied = round2(next - balance);
  if (applied <= 0) return { next: balance, applied: 0 };
  return { next: round2(next), applied };
}

export function parsePolicyDate(value: string | null | undefined): Date | null {
  return parseUtcDateOnly(value);
}

export function projectBalance(input: ProjectBalanceInput): ProjectBalanceResult {
  if (Number.isNaN(input.asOf.getTime()) || Number.isNaN(input.until.getTime())) {
    return {
      projected: round2(Math.max(0, input.currentBalance)),
      accrued: 0,
      forfeited: 0,
      eligible: false,
      periods: 0,
    };
  }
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
  const currentPeriodEvent = currentPeriodWaitingAccrual(input, until);
  if (currentPeriodEvent) {
    events.push(currentPeriodEvent);
  }
  if (input.usageEvents && input.usageEvents.length > 0) {
    for (const usage of input.usageEvents) {
      if (usage.days > 0) events.push({ kind: "usage", at: usage.at, days: usage.days });
    }
  } else if (input.scheduledUsage && input.scheduledUsage > 0) {
    events.push({ kind: "usage", at: input.asOf, days: input.scheduledUsage });
  }
  events.sort((a, b) => {
    if (a.at.getTime() !== b.at.getTime()) return a.at.getTime() - b.at.getTime();
    return EVENT_ORDER[a.kind] - EVENT_ORDER[b.kind];
  });

  let balance = input.currentBalance;
  let accrued = 0;
  let forfeited = 0;
  const rate =
    input.accrualRate == null || !Number.isFinite(input.accrualRate)
      ? 0
      : input.accrualRate;
  const amount = accrualAmount(rate, input.accrualPeriod);
  const untilDate = parseUtcDateOnly(utcDateKey(until)) ?? until;

  for (const event of events) {
    if (event.kind === "usage") {
      balance = round2(Math.max(0, balance - event.days));
      continue;
    }
    if (event.kind === "carryover") {
      const applied = applyCarryover(balance, input.maxCarryover);
      forfeited = round2(forfeited + applied.forfeited);
      balance = applied.next;
      continue;
    }
    const periodEnd = periodEndDate(input.accrualPeriod || "", event.key);
    const eligibilityAsOf =
      periodEnd && periodEnd.getTime() < untilDate.getTime() ? periodEnd : untilDate;
    if (
      !isWaitingPeriodComplete({
        hireDate: input.hireDate,
        waitingPeriodDays: input.waitingPeriodDays,
        asOf: eligibilityAsOf,
      })
    ) {
      continue;
    }
    const credited = applyAccrual(balance, amount, input.maxBalance);
    if (credited.applied <= 0) continue;
    accrued = round2(accrued + credited.applied);
    balance = credited.next;
  }

  const projected = round2(Math.max(0, balance));

  return {
    projected,
    accrued: round2(accrued),
    forfeited: round2(forfeited),
    eligible,
    periods: keys.length + (currentPeriodEvent ? 1 : 0),
  };
}

function currentPeriodWaitingAccrual(
  input: ProjectBalanceInput,
  until: Date
): Extract<ProjectionEvent, { kind: "accrual" }> | null {
  const period = input.accrualPeriod || "";
  if (!period || period === "none") return null;
  if (
    isWaitingPeriodComplete({
      hireDate: input.hireDate,
      waitingPeriodDays: input.waitingPeriodDays,
      asOf: input.asOf,
    })
  ) {
    return null;
  }
  const key = accrualPeriodKey(period, input.asOf);
  if (!key) return null;
  const periodEnd = periodEndDate(period, key);
  const untilDate = parseUtcDateOnly(utcDateKey(until)) ?? until;
  const eligibilityAsOf =
    periodEnd && periodEnd.getTime() < untilDate.getTime() ? periodEnd : untilDate;
  if (
    !isWaitingPeriodComplete({
      hireDate: input.hireDate,
      waitingPeriodDays: input.waitingPeriodDays,
      asOf: eligibilityAsOf,
    })
  ) {
    return null;
  }
  const eligibleOn = waitingPeriodEndDate(
    input.hireDate ?? "",
    input.waitingPeriodDays ?? 0
  );
  const at = parseUtcDateOnly(eligibleOn) ?? input.asOf;
  return { kind: "accrual", at, key };
}

type PendingLeave = {
  startDate: string;
  endDate: string;
  daysRequested: string | number;
  status?: string | null;
};

/** Pending requests only — approved leave is already deducted from the live balance. */
export function usageEventsFromPending(
  requests: PendingLeave[],
  asOf: Date,
  until: Date
): Array<{ at: Date; days: number }> {
  if (Number.isNaN(asOf.getTime()) || Number.isNaN(until.getTime())) return [];
  const from = utcDateKey(asOf);
  const to = utcDateKey(until.getTime() < asOf.getTime() ? asOf : until);
  const events: Array<{ at: Date; days: number }> = [];
  for (const request of requests) {
    if (request.status && request.status !== "pending") continue;
    const start = String(request.startDate).slice(0, 10);
    const end = String(request.endDate).slice(0, 10);
    if (end < from || start > to) continue;
    const days = parseFloat(String(request.daysRequested));
    const at = parseUtcDateOnly(start);
    if (!at || !Number.isFinite(days) || days <= 0) continue;
    events.push({ at, days });
  }
  return events;
}

export function pendingDaysOverlapping(
  requests: PendingLeave[],
  asOf: Date,
  until: Date
): number {
  return round2(
    usageEventsFromPending(requests, asOf, until).reduce(
      (sum, event) => sum + event.days,
      0
    )
  );
}
