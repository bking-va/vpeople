import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, inArray } from "drizzle-orm";
import { auditLogs, employees, employeeTasks, taskTemplates } from "@/lib/db/schema";
import { seedChecklistTemplates } from "@/lib/seed-checklist-templates";
import { instantiateChecklist, loadChecklistBoard, markTaskDone } from "@/lib/checklists";
import { PEOPLE_OPS_CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

describe("People Ops checklists (Postgres)", () => {
  const runId = Date.now();
  const ids = { employees: [] as number[], tasks: [] as number[] };

  afterAll(async () => {
    try {
      for (const id of ids.tasks) {
        await db.delete(employeeTasks).where(eq(employeeTasks.id, id));
      }
      if (ids.employees.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.employeeId, ids.employees));
      }
      for (const id of ids.employees) {
        await db.delete(employees).where(eq(employees.id, id));
      }
    } finally {
      await pool.end();
    }
  });

  test("seed is idempotent and does not create employee tasks", async () => {
    const first = await seedChecklistTemplates(db);
    const second = await seedChecklistTemplates(db);
    expect(second.inserted).toBe(0);
    expect(first.inserted + first.skipped).toBe(PEOPLE_OPS_CHECKLIST_TEMPLATES.length);
  });

  test("instantiates onboarding tracks in-app without emailing", async () => {
    const [actor] = await db
      .insert(employees)
      .values({
        employeeNumber: `CL_ACT_${runId}`,
        firstName: "Checklist",
        lastName: "Actor",
        email: `checklist.actor.${runId}@vendasta.com`,
        hireDate: "2019-01-01",
        employmentStatus: "full_time",
        accessLevel: "full_admin",
      })
      .returning();
    ids.employees.push(actor.id);

    const [hire] = await db
      .insert(employees)
      .values({
        employeeNumber: `CL_HIRE_${runId}`,
        firstName: "Checklist",
        lastName: "Hire",
        email: `checklist.hire.${runId}@vendasta.com`,
        hireDate: "2026-06-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
      })
      .returning();
    ids.employees.push(hire.id);

    const created = await instantiateChecklist(
      {
        employeeId: hire.id,
        actorId: actor.id,
        kind: "onboarding",
        startDate: "2026-06-01",
      },
      db
    );
    expect(created.created).toBeGreaterThan(0);

    const again = await instantiateChecklist(
      {
        employeeId: hire.id,
        actorId: actor.id,
        kind: "onboarding",
        startDate: "2026-06-01",
      },
      db
    );
    expect(again.created).toBe(0);

    const tasks = await db
      .select()
      .from(employeeTasks)
      .where(eq(employeeTasks.employeeId, hire.id));
    ids.tasks.push(...tasks.map((row) => row.id));
    const tracks = new Set(tasks.map((row) => row.track).filter(Boolean));
    expect(tracks.has("people_ops")).toBe(true);
    expect(tracks.has("it")).toBe(true);
    expect(JSON.stringify(tasks)).not.toMatch(/mailto:|sendEmail|notification/i);

    const board = await loadChecklistBoard("2026-06-10", db);
    const row = board.find((item) => item.employeeId === hire.id);
    expect(row?.kind).toBe("onboarding");
    expect(row?.total).toBeGreaterThan(0);

    const hrTask = tasks.find(
      (task) => task.track === "people_ops" && task.assignedToId !== hire.id
    );
    expect(hrTask).toBeTruthy();
    const denied = await markTaskDone(
      { taskId: hrTask!.id, actorId: hire.id, isPeopleOps: false },
      db
    );
    expect(denied.ok).toBe(false);
  });
});
