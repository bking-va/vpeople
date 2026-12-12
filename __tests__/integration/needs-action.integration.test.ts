import { NextRequest } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, inArray } from "drizzle-orm";
import {
  accessLevels,
  auditLogs,
  candidates,
  employeeTasks,
  employees,
  jobOpenings,
} from "@/lib/db/schema";
import { listNeedsAction, completeEmployeeTask } from "@/lib/needs-action";
import { listProbationCheckIns, listUpcomingNewHires } from "@/lib/hire-lists";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

import { auth } from "@/lib/auth";
import { PATCH as patchTask } from "@/app/api/tasks/[id]/route";

const mockedAuth = auth as jest.MockedFunction<typeof auth>;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

function session(user: { email: string; employeeId: number; role: string }) {
  mockedAuth.mockResolvedValue({
    user: { ...user, name: user.email, id: `user-${user.employeeId}` },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  } as never);
}

describe("People Ops needs action (Postgres)", () => {
  const runId = Date.now();
  const ids = {
    employees: [] as number[],
    openings: [] as number[],
    candidates: [] as number[],
    tasks: [] as number[],
  };
  let admin: { id: number; email: string };
  let outsider: { id: number; email: string };
  let hire: { id: number };
  let staleCandidateId: number;
  let taskId: number;

  beforeAll(async () => {
    await db
      .insert(accessLevels)
      .values({
        name: `Ops Admin ${runId}`,
        code: "full_admin",
        canManageUsers: true,
        canViewCompensation: true,
        canEditCompensation: true,
        canViewSensitivePersonalInfo: true,
        canEditSensitivePersonalInfo: true,
        canViewBankInfo: true,
        canEditBankInfo: true,
        canManageSettings: true,
        canApproveTimeOff: true,
        canApproveCompensationChanges: true,
      })
      .onConflictDoNothing();

    const today = new Date().toISOString().slice(0, 10);
    const [adminRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `OPS_ADM_${runId}`,
        firstName: "Ops",
        lastName: "Admin",
        email: `ops.admin.${runId}@vendasta.com`,
        hireDate: "2018-01-01",
        employmentStatus: "full_time",
        accessLevel: "full_admin",
        jobTitle: "VP People",
      })
      .returning();
    admin = adminRow;
    ids.employees.push(admin.id);

    const [outRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `OPS_OUT_${runId}`,
        firstName: "Ops",
        lastName: "Outsider",
        email: `ops.out.${runId}@vendasta.com`,
        hireDate: "2022-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Analyst",
      })
      .returning();
    outsider = outRow;
    ids.employees.push(outsider.id);

    const [hireRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `OPS_HIRE_${runId}`,
        firstName: "Ops",
        lastName: "Newhire",
        email: `ops.hire.${runId}@vendasta.com`,
        hireDate: today,
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Engineer",
        managerId: admin.id,
      })
      .returning();
    hire = hireRow;
    ids.employees.push(hire.id);

    const [futureRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `OPS_FUT_${runId}`,
        firstName: "Ops",
        lastName: "Future",
        email: `ops.future.${runId}@vendasta.com`,
        hireDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Designer",
      })
      .returning();
    ids.employees.push(futureRow.id);

    const [openRow] = await db
      .insert(jobOpenings)
      .values({
        title: `Ops Opening ${runId}`,
        employmentType: "full_time",
        status: "open",
        hiringLeadId: admin.id,
      })
      .returning();
    ids.openings.push(openRow.id);

    const appliedAt = new Date(Date.now() - 60 * 60 * 60 * 1000);
    const [candRow] = await db
      .insert(candidates)
      .values({
        jobOpeningId: openRow.id,
        firstName: "Ops",
        lastName: `Stale${runId}`,
        email: `ops.stale.${runId}@example.test`,
        stage: "new",
        source: "other",
        appliedAt,
      })
      .returning();
    staleCandidateId = candRow.id;
    ids.candidates.push(candRow.id);

    const [taskRow] = await db
      .insert(employeeTasks)
      .values({
        employeeId: hire.id,
        taskType: "onboarding",
        title: `Ops overdue ${runId}`,
        status: "pending",
        dueDate: "2020-01-01",
        assignedToId: admin.id,
      })
      .returning();
    taskId = taskRow.id;
    ids.tasks.push(taskRow.id);
  });

  afterAll(async () => {
    if (ids.employees.length > 0) {
      await db.delete(auditLogs).where(inArray(auditLogs.employeeId, ids.employees));
    }
    for (const id of ids.tasks) await db.delete(employeeTasks).where(eq(employeeTasks.id, id));
    for (const id of ids.candidates) await db.delete(candidates).where(eq(candidates.id, id));
    for (const id of ids.openings) await db.delete(jobOpenings).where(eq(jobOpenings.id, id));
    for (const id of [...ids.employees].reverse()) {
      await db.delete(employees).where(eq(employees.id, id));
    }
    await pool.end();
  });

  const adminViewer = () => ({
    employeeId: admin.id,
    accessLevel: "full_admin" as const,
    canManageUsers: true,
  });

  const outsiderViewer = () => ({
    employeeId: outsider.id,
    accessLevel: "employee" as const,
    canManageUsers: false,
  });

  test("People Ops sees stale New applicants and overdue onboarding", async () => {
    const items = await listNeedsAction({ viewer: adminViewer() });
    expect(items.some((item) => item.kind === "stale_applicant" && item.href.includes(String(staleCandidateId)))).toBe(
      true
    );
    expect(items.some((item) => item.kind === "onboarding_overdue" && item.taskId === taskId)).toBe(true);
  });

  test("employees do not receive the People Ops queue", async () => {
    const items = await listNeedsAction({ viewer: outsiderViewer() });
    expect(items).toEqual([]);
    expect(await listProbationCheckIns({ viewer: outsiderViewer() })).toEqual([]);
    expect(await listUpcomingNewHires({ viewer: outsiderViewer() })).toEqual([]);
  });

  test("probation list includes recent hires with a manager", async () => {
    const rows = await listProbationCheckIns({ viewer: adminViewer() });
    expect(rows.some((row) => row.id === hire.id && row.managerName)).toBe(true);
  });

  test("upcoming hire list includes hire dates in the next 6 days", async () => {
    const rows = await listUpcomingNewHires({ viewer: adminViewer() });
    expect(rows.some((row) => row.name.includes("Future"))).toBe(true);
  });

  test("People Ops can mark a task done; an outsider cannot", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const denied = await patchTask(
      new NextRequest(new URL(`/api/tasks/${taskId}`, "http://localhost:3000"), {
        method: "PATCH",
        body: JSON.stringify({ status: "completed" }),
      }),
      { params: Promise.resolve({ id: String(taskId) }) }
    );
    expect(denied.status).toBe(403);

    const asSubject = await completeEmployeeTask({
      taskId,
      actorId: hire.id,
      viewer: {
        employeeId: hire.id,
        accessLevel: "employee",
        canManageUsers: false,
      },
    });
    expect(asSubject.ok).toBe(false);

    const allowed = await completeEmployeeTask({
      taskId,
      actorId: admin.id,
      viewer: adminViewer(),
    });
    expect(allowed.ok).toBe(true);
  });
});
