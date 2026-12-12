import { mapApplicationStage } from "@/lib/bamboo-sync/map-ats";

/**
 * BambooHR ATS labels People Ops asked to keep, including the original spelling.
 * Additional labels are synced from imported candidate rows (exact text).
 */
export const BAMBOO_PIPELINE_STAGE_LABELS = [
  "New",
  "Talent Acquistion Lead Review",
  "Profile Screen Reject",
  "Out of Salary Range",
  "Phone Screen",
  "Interview",
  "Offer",
  "Offer Signed",
  "Hired",
  "Rejected",
] as const;

export function mapsToStageForLabel(label: string):
  | "new"
  | "phone_screen"
  | "interview"
  | "offer"
  | "hired"
  | "rejected" {
  const normalized = label.toLowerCase();
  if (normalized.includes("reject") || normalized.includes("out of salary")) {
    return "rejected";
  }
  return mapApplicationStage(label);
}

export function daysBetween(from: Date | string | null, to: Date | string | null): number | null {
  if (!from || !to) return null;
  const start = from instanceof Date ? from : new Date(from);
  const end = to instanceof Date ? to : new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const ms = end.getTime() - start.getTime();
  if (ms < 0) return null;
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** Applied date → Offer Signed date. */
export function timeToHireDays(opts: {
  appliedAt: Date | string | null;
  offerSignedAt: Date | string | null;
}): number | null {
  return daysBetween(opts.appliedAt, opts.offerSignedAt);
}

/** Job Opened → Offer Signed date. */
export function timeToFillDays(opts: {
  jobOpenedOn: string | null;
  offerSignedAt: Date | string | null;
}): number | null {
  return daysBetween(opts.jobOpenedOn, opts.offerSignedAt);
}

/** Job Opened → hire date. */
export function trueTimeToFillDays(opts: {
  jobOpenedOn: string | null;
  hireDate: string | null;
}): number | null {
  return daysBetween(opts.jobOpenedOn, opts.hireDate);
}

export function averageDays(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((value): value is number => typeof value === "number");
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((sum, value) => sum + value, 0) / nums.length);
}

export const STALE_NEW_APPLICANT_HOURS = 48;
