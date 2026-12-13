import {
  offboardingTaskDisplayTitle,
  offboardingTaskVisibleOnProfile,
} from "@/lib/checklist-match";

export type TimelineKind =
  | "hire"
  | "job"
  | "status"
  | "compensation"
  | "document"
  | "task"
  | "signature"
  | "profile_change";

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
  "profile_change",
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

export function visibleTimelineTaskEvents(
  tasks: Array<{
    id: number;
    title: string;
    status: string;
    dueDate: string | null;
    createdAt: Date;
    offboardingKind: string | null;
  }>,
  canViewTerminationDetails: boolean
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const row of tasks) {
    if (
      !offboardingTaskVisibleOnProfile({
        offboardingKind: row.offboardingKind,
        canViewTerminationDetails,
      })
    ) {
      continue;
    }
    events.push({
      id: `task-${row.id}`,
      date: row.dueDate || row.createdAt.toISOString().slice(0, 10),
      kind: "task",
      title: offboardingTaskDisplayTitle({
        title: row.title,
        offboardingKind: row.offboardingKind,
        canViewTerminationDetails,
      }),
      detail: row.status.replaceAll("_", " "),
    });
  }
  return events;
}
