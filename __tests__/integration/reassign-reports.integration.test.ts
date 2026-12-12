import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, inArray } from "drizzle-orm";
import { auditLogs, employees } from "@/lib/db/schema";
import { listDirectReports, reassignDirectReports } from "@/lib/reassign-reports";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

describe("Reassign direct reports (Postgres)", () => {
  const runId = Date.now();
  const ids: number[] = [];

  afterAll(async () => {
    try {
      if (ids.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.employeeId, ids));
      }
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

  test("a successor who is a current report is not made their own manager", async () => {
    const [boss] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_BOSS_${runId}`,
        firstName: "Skip",
        lastName: "Level",
        email: `skip.level.${runId}@vendasta.com`,
        hireDate: "2015-01-01",
        employmentStatus: "full_time",
        accessLevel: "full_admin",
      })
      .returning();
    ids.push(boss.id);
    const [leaving] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_LV2_${runId}`,
        firstName: "Departing",
        lastName: "Lead",
        email: `departing.lead.${runId}@vendasta.com`,
        hireDate: "2017-01-01",
        employmentStatus: "full_time",
        accessLevel: "manager",
        managerId: boss.id,
      })
      .returning();
    ids.push(leaving.id);
    const [successor] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_SUC_${runId}`,
        firstName: "Successor",
        lastName: "Lead",
        email: `successor.lead.${runId}@vendasta.com`,
        hireDate: "2020-01-01",
        employmentStatus: "full_time",
        accessLevel: "manager",
        managerId: leaving.id,
      })
      .returning();
    ids.push(successor.id);
    const [peer] = await db
      .insert(employees)
      .values({
        employeeNumber: `RS_PEER_${runId}`,
        firstName: "Peer",
        lastName: "Report",
        email: `peer.report.${runId}@vendasta.com`,
        hireDate: "2021-01-01",
        employmentStatus: "full_time",
        managerId: leaving.id,
      })
      .returning();
    ids.push(peer.id);

    const moved = await reassignDirectReports(
      { fromManagerId: leaving.id, toManagerId: successor.id, actorId: boss.id },
      db
    );
    expect(moved.ok).toBe(true);
    const [successorRow] = await db
      .select({ managerId: employees.managerId })
      .from(employees)
      .where(eq(employees.id, successor.id));
    expect(successorRow.managerId).toBe(boss.id);
    expect(successorRow.managerId).not.toBe(successor.id);
    const [peerRow] = await db
      .select({ managerId: employees.managerId })
      .from(employees)
      .where(eq(employees.id, peer.id));
    expect(peerRow.managerId).toBe(successor.id);
  });
});
