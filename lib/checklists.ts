import { and, eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  employeeTasks,
  employees,
  locations,
  taskTemplates,
} from "@/lib/db/schema";
import { createAuditLog } from "@/lib/audit";
import {
  dueDateFromStart,
  normalizeOffboardingKind,
  overdueOpenTasks,
  regionFromCountry,
  templateMatchesChecklist,
  type ChecklistBoardRow,
  type ChecklistRegion,
  type ChecklistTrack,
  type OffboardingKind,
} from "@/lib/checklist-match";
import { canCompleteAssignedTask } from "@/lib/task-completion";

type Executor = Pick<typeof db, "select" | "insert" | "update">;

export function ownerForTemplate(opts: {
  assignedToRole: string | null;
  employeeId: number;
  managerId: number | null;
  actorId: number;
}): number {
  if (opts.assignedToRole === "manager" && opts.managerId) return opts.managerId;
  if (opts.assignedToRole === "employee") return opts.employeeId;
  return opts.actorId;
}

export async function matchingChecklistTemplates(
  opts: {
    kind: "onboarding" | "offboarding";
    region?: ChecklistRegion | null;
    offboardingKind?: OffboardingKind | null;
  },
  executor: Executor = db
) {
  const rows = await executor
    .select()
    .from(taskTemplates)
    .where(eq(taskTemplates.taskType, opts.kind));
  return rows.filter((row) =>
    templateMatchesChecklist(
      {
        taskType: row.taskType,
        track: (row.track as ChecklistTrack | null) ?? null,
        region: row.region,
        offboardingKind: row.offboardingKind,
      },
      opts
    )
  );
}

export async function instantiateChecklist(
  opts: {
    employeeId: number;
    actorId: number;
    kind: "onboarding" | "offboarding";
    startDate: string;
    region?: ChecklistRegion | null;
    offboardingKind?: OffboardingKind | null;
  },
  executor: Executor = db
): Promise<{ created: number }> {
  const [employee] = await executor
    .select({
      id: employees.id,
      managerId: employees.managerId,
      locationId: employees.locationId,
    })
    .from(employees)
    .where(eq(employees.id, opts.employeeId))
    .limit(1);
  if (!employee) {
    return { created: 0 };
  }

  let region = opts.region ?? null;
  if (!region && employee.locationId) {
    const [location] = await executor
      .select({ country: locations.country })
      .from(locations)
      .where(eq(locations.id, employee.locationId))
      .limit(1);
    region = regionFromCountry(location?.country);
  }

  const templates = await matchingChecklistTemplates(
    {
      kind: opts.kind,
      region,
      offboardingKind: opts.offboardingKind ?? null,
    },
    executor
  );
  if (templates.length === 0) return { created: 0 };

  const existing = await executor
    .select({ templateId: employeeTasks.templateId })
    .from(employeeTasks)
    .where(
      and(
        eq(employeeTasks.employeeId, opts.employeeId),
        eq(employeeTasks.taskType, opts.kind)
      )
    );
  const have = new Set(existing.map((row) => row.templateId));
  const toInsert = templates.filter((template) => !have.has(template.id));
  if (toInsert.length === 0) return { created: 0 };

  await executor.insert(employeeTasks).values(
    toInsert.map((template) => ({
      employeeId: opts.employeeId,
      templateId: template.id,
      taskType: opts.kind,
      title: template.name,
      description: template.description,
      assignedToId: ownerForTemplate({
        assignedToRole: template.assignedToRole,
        employeeId: opts.employeeId,
        managerId: employee.managerId,
        actorId: opts.actorId,
      }),
      dueDate: dueDateFromStart(opts.startDate, template.dueDaysFromStart),
      status: "pending" as const,
      track: template.track,
      region: template.region,
      offboardingKind: template.offboardingKind,
    }))
  );
  return { created: toInsert.length };
}

export async function markTaskDone(
  opts: { taskId: number; actorId: number; isPeopleOps?: boolean },
  executor: Executor = db
) {
  const [task] = await executor
    .select()
    .from(employeeTasks)
    .where(eq(employeeTasks.id, opts.taskId))
    .limit(1);
  if (!task) return { ok: false as const, error: "Task not found", status: 404 };
  if (
    !canCompleteAssignedTask({
      isPeopleOps: opts.isPeopleOps === true,
      actorId: opts.actorId,
      assignedToId: task.assignedToId,
    })
  ) {
    return { ok: false as const, error: "Forbidden", status: 403 };
  }
  if (task.status === "completed") {
    return { ok: true as const, task };
  }
  const [updated] = await executor
    .update(employeeTasks)
    .set({
      status: "completed",
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(employeeTasks.id, opts.taskId))
    .returning();
  await createAuditLog({
    employeeId: opts.actorId,
    action: "checklist_task_completed",
    entityType: "employee_task",
    entityId: String(opts.taskId),
    changes: { employeeId: task.employeeId, title: task.title },
  });
  return { ok: true as const, task: updated };
}

export async function loadChecklistBoard(
  today: string,
  executor: Executor = db
): Promise<ChecklistBoardRow[]> {
  const rows = await executor
    .select({
      task: employeeTasks,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
    })
    .from(employeeTasks)
    .innerJoin(employees, eq(employeeTasks.employeeId, employees.id))
    .where(
      or(
        eq(employeeTasks.taskType, "onboarding"),
        eq(employeeTasks.taskType, "offboarding")
      )
    );

  const groups = new Map<string, ChecklistBoardRow>();
  for (const row of rows) {
    const kind = row.task.taskType;
    const key = `${row.task.employeeId}:${kind}`;
    const name = row.preferredName
      ? `${row.preferredName} ${row.lastName}`
      : `${row.firstName} ${row.lastName}`;
    if (!groups.has(key)) {
      groups.set(key, {
        employeeId: row.task.employeeId,
        employeeName: name,
        kind,
        region: row.task.region,
        offboardingKind: row.task.offboardingKind,
        total: 0,
        completed: 0,
        overdue: 0,
        percent: 0,
        tasks: [],
      });
    }
    const group = groups.get(key)!;
    group.tasks.push({
      id: row.task.id,
      title: row.task.title,
      status: row.task.status,
      dueDate: row.task.dueDate,
      track: row.task.track,
      assignedToId: row.task.assignedToId,
      offboardingKind: row.task.offboardingKind,
    });
  }

  const active: ChecklistBoardRow[] = [];
  for (const group of groups.values()) {
    const open = group.tasks.some(
      (task) => task.status !== "completed" && task.status !== "cancelled"
    );
    if (!open) continue;
    group.total = group.tasks.length;
    group.completed = group.tasks.filter((task) => task.status === "completed").length;
    group.overdue = overdueOpenTasks(group.tasks, today);
    group.percent =
      group.total === 0 ? 0 : Math.round((group.completed / group.total) * 100);
    active.push(group);
  }
  active.sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  return active;
}

export { normalizeOffboardingKind, regionFromCountry };
