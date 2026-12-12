export const CHECKLIST_TRACKS = [
  "people_ops",
  "operations",
  "it",
  "new_hire",
] as const;

export type ChecklistTrack = (typeof CHECKLIST_TRACKS)[number];

export const OFFBOARDING_KINDS = ["voluntary", "involuntary", "other"] as const;
export type OffboardingKind = (typeof OFFBOARDING_KINDS)[number];

export const CHECKLIST_REGIONS = ["CA", "IN", "US", "OTHER"] as const;
export type ChecklistRegion = (typeof CHECKLIST_REGIONS)[number];

export const TRACK_LABELS: Record<ChecklistTrack, string> = {
  people_ops: "People Ops",
  operations: "Operations",
  it: "IT",
  new_hire: "New hire",
};

export function isPeopleOps(opts: {
  accessLevel?: string | null;
  canManageUsers?: boolean | null;
  sessionRole?: string | null;
}): boolean {
  return (
    opts.accessLevel === "full_admin" ||
    opts.sessionRole === "full_admin" ||
    opts.canManageUsers === true
  );
}

/** Type-dependent offboarding creation needs termination-detail access; kind is never client-chosen. */
export function offboardingKindForChecklistCreate(opts: {
  kind: "onboarding" | "offboarding";
  canViewTerminationDetails: boolean;
  storedTerminationType?: string | null;
}): { ok: true; offboardingKind?: OffboardingKind } | { ok: false } {
  if (opts.kind !== "offboarding") return { ok: true };
  if (!opts.canViewTerminationDetails) return { ok: false };
  return {
    ok: true,
    offboardingKind: normalizeOffboardingKind(opts.storedTerminationType),
  };
}

export function normalizeOffboardingKind(
  value: string | null | undefined
): OffboardingKind {
  const raw = (value || "").trim().toLowerCase();
  if (raw === "voluntary" || raw === "resignation") return "voluntary";
  if (
    raw === "involuntary" ||
    raw === "termination" ||
    raw === "layoff" ||
    raw === "dismissed"
  ) {
    return "involuntary";
  }
  return "other";
}

export function regionFromCountry(
  country: string | null | undefined
): ChecklistRegion {
  const n = (country || "").trim().toLowerCase();
  if (!n) return "OTHER";
  if (n === "ca" || n.includes("canada")) return "CA";
  if (n === "in" || n.includes("india")) return "IN";
  if (
    n === "us" ||
    n === "usa" ||
    n.includes("united states") ||
    n.includes("u.s.")
  ) {
    return "US";
  }
  return "OTHER";
}

export type ChecklistTemplateMatch = {
  taskType: string;
  track: ChecklistTrack | null;
  region: string | null;
  offboardingKind: string | null;
};

export function templateMatchesChecklist(
  template: ChecklistTemplateMatch,
  opts: {
    kind: "onboarding" | "offboarding";
    region?: ChecklistRegion | null;
    offboardingKind?: OffboardingKind | null;
  }
): boolean {
  if (template.taskType !== opts.kind) return false;
  if (opts.kind === "onboarding") return true;
  if (
    template.offboardingKind &&
    opts.offboardingKind &&
    template.offboardingKind !== opts.offboardingKind
  ) {
    return false;
  }
  if (template.region && opts.region && template.region !== opts.region) {
    return false;
  }
  return true;
}

export function dueDateFromStart(
  startDate: string,
  dueDaysFromStart: number | null | undefined
): string | null {
  if (dueDaysFromStart == null) return null;
  const due = new Date(`${startDate}T00:00:00.000Z`);
  if (Number.isNaN(due.getTime())) return null;
  due.setUTCDate(due.getUTCDate() + dueDaysFromStart);
  return due.toISOString().slice(0, 10);
}

export function checklistProgress(tasks: { status: string }[]): {
  total: number;
  completed: number;
  overdue: number;
  percent: number;
} {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "completed").length;
  const overdue = 0;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, overdue, percent };
}

export const TYPE_SPECIFIC_OFFBOARDING_TITLE = "Offboarding follow-up";

/** Type-specific offboarding tasks stay off profiles that cannot see termination details. */
export function offboardingTaskVisibleOnProfile(opts: {
  offboardingKind: string | null | undefined;
  canViewTerminationDetails: boolean;
  isPeopleOps?: boolean;
}): boolean {
  if (!opts.offboardingKind) return true;
  return opts.canViewTerminationDetails || opts.isPeopleOps === true;
}

/** Stored titles may still name a departure type; unauthorized viewers only see a generic label. */
export function offboardingTaskDisplayTitle(opts: {
  title: string;
  offboardingKind: string | null | undefined;
  canViewTerminationDetails: boolean;
}): string {
  if (!opts.offboardingKind) return opts.title;
  if (!opts.canViewTerminationDetails) return TYPE_SPECIFIC_OFFBOARDING_TITLE;
  return opts.title;
}

/** Termination type is withheld unless the viewer may see termination details. */
export function offboardingKindForViewer(opts: {
  offboardingKind: string | null | undefined;
  canViewTerminationDetails: boolean;
}): string | null {
  if (!opts.offboardingKind) return null;
  if (!opts.canViewTerminationDetails) return null;
  return opts.offboardingKind;
}

export function redactChecklistBoardRows(
  rows: ChecklistBoardRow[],
  canViewTerminationDetails: boolean,
  today?: string
): ChecklistBoardRow[] {
  return rows.map((row) => {
    const tasks = row.tasks
      .filter((task) =>
        offboardingTaskVisibleOnProfile({
          offboardingKind: task.offboardingKind,
          canViewTerminationDetails,
        })
      )
      .map((task) => ({
        ...task,
        title: offboardingTaskDisplayTitle({
          title: task.title,
          offboardingKind: task.offboardingKind,
          canViewTerminationDetails,
        }),
        offboardingKind: offboardingKindForViewer({
          offboardingKind: task.offboardingKind,
          canViewTerminationDetails,
        }),
      }));
    const progress = checklistProgress(tasks);
    return {
      ...row,
      offboardingKind: offboardingKindForViewer({
        offboardingKind: row.offboardingKind,
        canViewTerminationDetails,
      }),
      total: progress.total,
      completed: progress.completed,
      percent: progress.percent,
      overdue: today ? overdueOpenTasks(tasks, today) : progress.overdue,
      tasks,
    };
  });
}

export function overdueOpenTasks(
  tasks: { status: string; dueDate: string | null }[],
  today: string
): number {
  return tasks.filter(
    (task) =>
      task.status !== "completed" &&
      task.status !== "cancelled" &&
      task.dueDate != null &&
      task.dueDate < today
  ).length;
}

export type ChecklistBoardRow = {
  employeeId: number;
  employeeName: string;
  kind: string;
  region: string | null;
  offboardingKind: string | null;
  total: number;
  completed: number;
  overdue: number;
  percent: number;
  tasks: Array<{
    id: number;
    title: string;
    status: string;
    dueDate: string | null;
    track: string | null;
    assignedToId: number | null;
    offboardingKind: string | null;
  }>;
};
