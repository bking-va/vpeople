import {
  type FxRateMap,
  type UsdEquivalent,
  usdEquivalentForVisiblePay,
} from "@/lib/fx";

export const COMPENSATION_REPORT_FIELDS = [
  "payRate",
  "payCurrency",
  "payRateUsd",
] as const;

export function visibleCustomReportFields(
  fields: string[],
  canViewCompensation: boolean
): string[] {
  if (canViewCompensation) return fields;
  return fields.filter(
    (field) =>
      !COMPENSATION_REPORT_FIELDS.includes(
        field as (typeof COMPENSATION_REPORT_FIELDS)[number]
      )
  );
}

export function latestPayByEmployee<
  T extends { employeeId: number; effectiveDate: string | null; id: number },
>(rows: T[]): Map<number, T> {
  const latest = new Map<number, T>();
  for (const row of rows) {
    const current = latest.get(row.employeeId);
    if (!current) {
      latest.set(row.employeeId, row);
      continue;
    }
    const newer =
      (row.effectiveDate || "") > (current.effectiveDate || "") ||
      ((row.effectiveDate || "") === (current.effectiveDate || "") &&
        row.id > current.id);
    if (newer) latest.set(row.employeeId, row);
  }
  return latest;
}

export function usdPayForDirectory(opts: {
  visible: boolean;
  showUsd: boolean;
  amount: string | number | null | undefined;
  currency: string | null | undefined;
  rates: FxRateMap;
}): UsdEquivalent | null {
  if (!opts.showUsd) return null;
  return usdEquivalentForVisiblePay({
    visible: opts.visible,
    amount: opts.amount,
    currency: opts.currency,
    rates: opts.rates,
  });
}
