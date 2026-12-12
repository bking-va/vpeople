import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import { employees } from "@/lib/db/schema";
import { listDirectReports, reassignDirectReports } from "@/lib/reassign-reports";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

describe("Reassign direct reports (Postgres)", () => {
  const runId = Date.now();
  const ids: number[] = [];

  afterAll(async () => {
    try {
      for (const id of ids.reverse()) {
        await db.delete(employees).where(eq(employees.id, id));
      }
    } finally {
      await pool.end();
    }
  });

  test("moves reports to a new manager and refuses the same person", async () => {
    const [manager] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_MGR_${runId}`,
        firstName: "Leaving",
        lastName: "Manager",
        email: `leaving.manager.${runId}@vendasta.com`,
        hireDate: "2019-01-01",
        employmentStatus: "full_time",
        accessLevel: "manager",
      })
      .returning();
    ids.push(manager.id);
    const [next] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_NEXT_${runId}`,
        firstName: "Next",
        lastName: "Manager",
        email: `next.manager.${runId}@vendasta.com`,
        hireDate: "2018-01-01",
        employmentStatus: "full_time",
        accessLevel: "manager",
      })
      .returning();
    ids.push(next.id);
    const [report] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_REP_${runId}`,
        firstName: "Direct",
        lastName: "Report",
        email: `direct.report.${runId}@vendasta.com`,
        hireDate: "2022-01-01",
        employmentStatus: "full_time",
        managerId: manager.id,
      })
      .returning();
    ids.push(report.id);

    expect((await listDirectReports(manager.id, db)).map((row) => row.id)).toEqual([
      report.id,
    ]);
    const same = await reassignDirectReports(
      { fromManagerId: manager.id, toManagerId: manager.id, actorId: next.id },
      db
    );
    expect(same.ok).toBe(false);

    const moved = await reassignDirectReports(
      { fromManagerId: manager.id, toManagerId: next.id, actorId: next.id },
      db
    );
    expect(moved.ok).toBe(true);
    const [updated] = await db
      .select({ managerId: employees.managerId })
      .from(employees)
      .where(eq(employees.id, report.id));
    expect(updated.managerId).toBe(next.id);
  });
});
