import { and, eq, inArray, lt, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  candidates,
  documents,
  employeeTasks,
  employees,
  jobOpenings,
  profileChangeRequests,
} from "@/lib/db/schema";
import { canViewTerminationDetails, isPeopleOps } from "@/lib/authz";
import { offboardingTaskDisplayTitle } from "@/lib/checklist-match";
import { employeeInScope, scopedEmployeeIds, type EmployeeScopeViewer } from "@/lib/employee-scope";
import { canCompleteAssignedTask } from "@/lib/task-completion";
import { getVisiblePendingApprovals } from "@/lib/approvals";
import { employeeDisplayName } from "@/lib/org-chart";
import { profileChangeReviewSummary, profileChangeTitle } from "@/lib/self-service";
import { isOlderThanHours, isOverdueOn, utcToday } from "@/lib/date-windows";

export const STALE_NEW_APPLICANT_HOURS = 48;
export const PROBATION_LOOKBACK_DAYS = 14;
export const UPCOMING_HIRE_DAYS = 6;

export type NeedsActionKind =
  | "signature"
  | "approval"
  | "onboarding_overdue"
  | "offboarding_overdue"
  | "stale_applicant"
  | "leaver_open_task"
  | "profile_change";

export type NeedsActionItem = {
  id: string;
  kind: NeedsActionKind;
  title: string;
  subtitle: string;
  href: string;
  detail?: string;
  action: "approve" | "open" | "complete" | "review_profile_change";
  requestId?: number;
  stepOrder?: number;
  taskId?: number;
  profileChangeId?: number;
};

export async function listNeedsAction(opts: {
  viewer: EmployeeScopeViewer;
  now?: Date;
}): Promise<NeedsActionItem[]> {
  if (!isPeopleOps(opts.viewer)) return [];

  const now = opts.now ?? new Date();
  const today = utcToday(now);
  const allowed = await scopedEmployeeIds(opts.viewer);
  const items: NeedsActionItem[] = [];

  const pendingProfileChanges = await db
    .select({
      id: profileChangeRequests.id,
      employeeId: profileChangeRequests.employeeId,
      fieldGroup: profileChangeRequests.fieldGroup,
      payload: profileChangeRequests.payload,
      previousValues: profileChangeRequests.previousValues,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(profileChangeRequests)
    .innerJoin(employees, eq(profileChangeRequests.employeeId, employees.id))
    .where(eq(profileChangeRequests.status, "pending"))
    .limit(80);

  for (const row of pendingProfileChanges) {
    if (!employeeInScope(row.employeeId, allowed)) continue;
    items.push({
      id: `profile-change-${row.id}`,
      kind: "profile_change",
      title: profileChangeTitle(row.fieldGroup),
      subtitle: `${employeeDisplayName(row)} · awaiting review`,
      detail: profileChangeReviewSummary({
        group: row.fieldGroup,
        payload: row.payload,
        previousValues: row.previousValues,
      }),
      href: `/people/${row.employeeId}?tab=personal`,
      action: "review_profile_change",
      profileChangeId: row.id,
    });
  }

  const pendingApprovals = await getVisiblePendingApprovals(opts.viewer.employeeId, true);
  for (const item of pendingApprovals) {
    items.push({
      id: `approval-${item.request.id}-${item.step.stepOrder}`,
      kind: "approval",
      title: `Approve ${item.request.entityType.replaceAll("_", " ")}`,
      subtitle: `${item.requester.firstName} ${item.requester.lastName}`,
      href: "/approvals",
      action: "approve",
      requestId: item.request.id,
      stepOrder: item.step.stepOrder,
    });
  }

  const signatures = await db
    .select({
      id: documents.id,
      title: documents.title,
      employeeId: documents.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(documents)
    .innerJoin(employees, eq(documents.employeeId, employees.id))
    .where(eq(documents.status, "pending_signature"))
    .limit(50);

  for (const row of signatures) {
    if (!employeeInScope(row.employeeId, allowed)) continue;
    items.push({
      id: `signature-${row.id}`,
      kind: "signature",
      title: row.title,
      subtitle: `${employeeDisplayName(row)} · pending signature`,
      href: `/people/${row.employeeId}?tab=documents`,
      action: "open",
    });
  }

  const overdueTasks = await db
    .select({
      id: employeeTasks.id,
      title: employeeTasks.title,
      taskType: employeeTasks.taskType,
      offboardingKind: employeeTasks.offboardingKind,
      dueDate: employeeTasks.dueDate,
      employeeId: employeeTasks.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(employeeTasks)
    .innerJoin(employees, eq(employeeTasks.employeeId, employees.id))
    .where(
      and(
        inArray(employeeTasks.status, ["pending", "in_progress"]),
        inArray(employeeTasks.taskType, ["onboarding", "offboarding"]),
        lt(employeeTasks.dueDate, today)
      )
    )
    .limit(80);

  for (const row of overdueTasks) {
    if (!employeeInScope(row.employeeId, allowed)) continue;
    if (!isOverdueOn(row.dueDate, today)) continue;
    const kind = row.taskType === "offboarding" ? "offboarding_overdue" : "onboarding_overdue";
    items.push({
      id: `task-${row.id}`,
      kind,
      title: offboardingTaskDisplayTitle({
        title: row.title,
        offboardingKind: row.offboardingKind,
        canViewTerminationDetails: canViewTerminationDetails({
          isViewingSelf: false,
          canViewSensitivePersonalInfo: opts.viewer.canViewSensitivePersonalInfo === true,
        }),
      }),
      subtitle: `${employeeDisplayName(row)} · due ${row.dueDate}`,
      href: `/people/${row.employeeId}?tab=tasks`,
      action: "complete",
      taskId: row.id,
    });
  }

  const leavers = await db
    .select({
      id: employeeTasks.id,
      title: employeeTasks.title,
      offboardingKind: employeeTasks.offboardingKind,
      employeeId: employeeTasks.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(employeeTasks)
    .innerJoin(employees, eq(employeeTasks.employeeId, employees.id))
    .where(
      and(
        eq(employees.employmentStatus, "terminated"),
        eq(employeeTasks.taskType, "offboarding"),
        or(eq(employeeTasks.status, "pending"), eq(employeeTasks.status, "in_progress"))
      )
    )
    .limit(50);

  const overdueIds = new Set(items.filter((item) => item.taskId).map((item) => item.taskId));
  for (const row of leavers) {
    if (!employeeInScope(row.employeeId, allowed)) continue;
    if (overdueIds.has(row.id)) continue;
    items.push({
      id: `leaver-${row.id}`,
      kind: "leaver_open_task",
      title: offboardingTaskDisplayTitle({
        title: row.title,
        offboardingKind: row.offboardingKind,
        canViewTerminationDetails: canViewTerminationDetails({
          isViewingSelf: false,
          canViewSensitivePersonalInfo: opts.viewer.canViewSensitivePersonalInfo === true,
        }),
      }),
      subtitle: `${employeeDisplayName(row)} · open offboarding task`,
      href: `/people/${row.employeeId}?tab=tasks`,
      action: "complete",
      taskId: row.id,
    });
  }

  const newApplicants = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      appliedAt: candidates.appliedAt,
      jobTitle: jobOpenings.title,
    })
    .from(candidates)
    .innerJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id))
    .where(eq(candidates.stage, "new"))
    .limit(80);

  for (const row of newApplicants) {
    if (!isOlderThanHours(row.appliedAt, now, STALE_NEW_APPLICANT_HOURS)) continue;
    items.push({
      id: `applicant-${row.id}`,
      kind: "stale_applicant",
      title: `${row.firstName} ${row.lastName}`,
      subtitle: `${row.jobTitle} · New for more than ${STALE_NEW_APPLICANT_HOURS} hours`,
      href: `/hiring/candidates/${row.id}`,
      action: "open",
    });
  }

  return items;
}

export async function completeEmployeeTask(opts: {
  taskId: number;
  actorId: number;
  viewer: EmployeeScopeViewer;
}) {
  const [task] = await db
    .select()
    .from(employeeTasks)
    .where(eq(employeeTasks.id, opts.taskId))
    .limit(1);
  if (!task) return { ok: false as const, status: 404, error: "Task not found" };

  const allowed = await scopedEmployeeIds(opts.viewer);
  const canComplete = canCompleteAssignedTask({
    isPeopleOps: isPeopleOps(opts.viewer),
    actorId: opts.actorId,
    assignedToId: task.assignedToId,
  });
  if (!canComplete || !employeeInScope(task.employeeId, allowed)) {
    return { ok: false as const, status: 403, error: "Forbidden" };
  }

  await db
    .update(employeeTasks)
    .set({
      status: "completed",
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(employeeTasks.id, opts.taskId));

  const { createAuditLog } = await import("@/lib/audit");
  await createAuditLog({
    employeeId: opts.actorId,
    action: "task_completed",
    entityType: "employee_task",
    entityId: String(opts.taskId),
    changes: { taskId: opts.taskId, employeeId: task.employeeId },
  });

  return { ok: true as const };
}
