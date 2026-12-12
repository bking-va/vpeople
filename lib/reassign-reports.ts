import { and, eq, ne, not } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { createAuditLog } from "@/lib/audit";

type Executor = Pick<typeof db, "select" | "update">;

export async function listDirectReports(
  managerId: number,
  executor: Executor = db
) {
  return executor
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      jobTitle: employees.jobTitle,
    })
    .from(employees)
    .where(
      and(
        eq(employees.managerId, managerId),
        not(eq(employees.employmentStatus, "terminated"))
      )
    );
}

export async function reassignDirectReports(
  opts: {
    fromManagerId: number;
    toManagerId: number;
    actorId: number;
  },
  executor: Executor = db
) {
  if (opts.fromManagerId === opts.toManagerId) {
    return { ok: false as const, error: "Pick a different manager", status: 400 };
  }
  const [target] = await executor
    .select({
      id: employees.id,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(eq(employees.id, opts.toManagerId))
    .limit(1);
  if (!target || target.employmentStatus === "terminated") {
    return { ok: false as const, error: "New manager not found", status: 400 };
  }

  const [from] = await executor
    .select({ managerId: employees.managerId })
    .from(employees)
    .where(eq(employees.id, opts.fromManagerId))
    .limit(1);

  const reports = await listDirectReports(opts.fromManagerId, executor);
  if (reports.length === 0) {
    return { ok: true as const, moved: 0 };
  }

  const successorWasReport = reports.some((row) => row.id === opts.toManagerId);

  await executor
    .update(employees)
    .set({ managerId: opts.toManagerId, updatedAt: new Date() })
    .where(
      and(
        eq(employees.managerId, opts.fromManagerId),
        ne(employees.id, opts.fromManagerId),
        ne(employees.id, opts.toManagerId),
        not(eq(employees.employmentStatus, "terminated"))
      )
    );

  if (successorWasReport) {
    const skipLevel =
      from?.managerId && from.managerId !== opts.toManagerId ? from.managerId : null;
    await executor
      .update(employees)
      .set({ managerId: skipLevel, updatedAt: new Date() })
      .where(eq(employees.id, opts.toManagerId));
  }

  await createAuditLog({
    employeeId: opts.actorId,
    action: "direct_reports_reassigned",
    entityType: "employee",
    entityId: String(opts.fromManagerId),
    changes: {
      toManagerId: opts.toManagerId,
      reportCount: reports.length,
    },
  });

  return { ok: true as const, moved: reports.length };
}
