export type TimelineKind =
  | "hire"
  | "job"
  | "status"
  | "compensation"
  | "document"
  | "task"
  | "signature";

export type TimelineEvent = {
  id: string;
  date: string;
  kind: TimelineKind;
  title: string;
  detail: string | null;
};

const KIND_ORDER: TimelineKind[] = [
  "compensation",
  "status",
  "job",
  "signature",
  "document",
  "task",
  "hire",
];

export function mergeTimelineEvents(events: TimelineEvent[]): TimelineEvent[] {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const kindDiff = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
    if (kindDiff !== 0) return kindDiff;
    return a.id.localeCompare(b.id);
  });
}

export function compensationTimelineDetail(opts: {
  canViewCompensation: boolean;
  payType?: string | null;
  changeReason?: string | null;
}): string | null {
  if (!opts.canViewCompensation) return null;
  return [opts.payType, opts.changeReason].filter(Boolean).join(" · ") || "Compensation change";
}

export function includeTimelineKind(
  kind: TimelineKind,
  access: {
    canViewCompensation: boolean;
    canViewDocuments: boolean;
    canViewStatusHistory: boolean;
  }
): boolean {
  if (kind === "compensation") return access.canViewCompensation;
  if (kind === "document" || kind === "signature") return access.canViewDocuments;
  if (kind === "status") return access.canViewStatusHistory;
  return true;
}
