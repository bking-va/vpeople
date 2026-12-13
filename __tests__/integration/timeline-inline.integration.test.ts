import { NextRequest } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import {
  accessLevels,
  auditLogs,
  compensationHistory,
  employees,
  jobHistory,
  profileChangeRequests,
} from "@/lib/db/schema";
import { getEmployeeTimeline } from "@/lib/timeline";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

import { auth } from "@/lib/auth";
import { PATCH as patchProfile } from "@/app/api/employees/[id]/profile/route";

const mockedAuth = auth as jest.MockedFunction<typeof auth>;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

function session(user: { email: string; employeeId: number; role: string }) {
  mockedAuth.mockResolvedValue({
    user: { ...user, name: user.email, id: `user-${user.employeeId}` },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  } as never);
}

describe("Profile timeline and inline edit (Postgres)", () => {
  const runId = Date.now();
  const ids = {
    employees: [] as number[],
    jobs: [] as number[],
    comps: [] as number[],
    changes: [] as number[],
  };
  let admin: { id: number; email: string };
  let subject: { id: number; email: string };
  let outsider: { id: number; email: string };

  beforeAll(async () => {
    await db
      .insert(accessLevels)
      .values({
        name: `Tl Admin ${runId}`,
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

    const [adminRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `TL_ADM_${runId}`,
        firstName: "Timeline",
        lastName: "Admin",
        email: `tl.admin.${runId}@vendasta.com`,
        hireDate: "2018-01-01",
        employmentStatus: "full_time",
        accessLevel: "full_admin",
        jobTitle: "VP People",
      })
      .returning();
    admin = adminRow;
    ids.employees.push(admin.id);

    const [subjectRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `TL_SUB_${runId}`,
        firstName: "Timeline",
        lastName: "Subject",
        preferredName: "Tess",
        email: `tl.subject.${runId}@vendasta.com`,
        hireDate: "2024-01-15",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Engineer",
      })
      .returning();
    subject = subjectRow;
    ids.employees.push(subject.id);

    const [outRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `TL_OUT_${runId}`,
        firstName: "Timeline",
        lastName: "Outsider",
        email: `tl.out.${runId}@vendasta.com`,
        hireDate: "2022-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
      })
      .returning();
    outsider = outRow;
    ids.employees.push(outsider.id);

    const [jobRow] = await db
      .insert(jobHistory)
      .values({
        employeeId: subject.id,
        effectiveDate: "2025-06-01",
        jobTitle: "Senior Engineer",
        comment: "Promotion",
      })
      .returning();
    ids.jobs.push(jobRow.id);

    const [compRow] = await db
      .insert(compensationHistory)
      .values({
        employeeId: subject.id,
        effectiveDate: "2025-06-01",
        payType: "salary",
        changeReason: "promotion",
        currency: "CAD",
      })
      .returning();
    ids.comps.push(compRow.id);
  });

  afterAll(async () => {
    for (const id of ids.changes) {
      await db.delete(profileChangeRequests).where(eq(profileChangeRequests.id, id));
    }
    for (const id of ids.comps) await db.delete(compensationHistory).where(eq(compensationHistory.id, id));
    for (const id of ids.jobs) await db.delete(jobHistory).where(eq(jobHistory.id, id));
    await db.delete(auditLogs).where(eq(auditLogs.entityId, String(subject.id)));
    for (const id of [...ids.employees].reverse()) {
      await db.delete(employees).where(eq(employees.id, id));
    }
    await pool.end();
  });

  test("timeline includes hire and job history, and hides compensation without pay access", async () => {
    const hidden = await getEmployeeTimeline({
      employeeId: subject.id,
      canViewCompensation: false,
      canViewDocuments: false,
      canViewStatusHistory: false,
      canViewTerminationDetails: false,
    });
    expect(hidden.some((event) => event.kind === "hire")).toBe(true);
    expect(hidden.some((event) => event.kind === "job")).toBe(true);
    expect(hidden.some((event) => event.kind === "compensation")).toBe(false);
    expect(hidden.some((event) => event.kind === "document")).toBe(false);
    expect(hidden.some((event) => event.kind === "status")).toBe(false);

    const visible = await getEmployeeTimeline({
      employeeId: subject.id,
      canViewCompensation: true,
      canViewDocuments: true,
      canViewStatusHistory: true,
      canViewTerminationDetails: true,
    });
    expect(visible.some((event) => event.kind === "compensation")).toBe(true);
    expect(JSON.stringify(visible)).not.toMatch(/payRate|sin|ssn/i);
  });

  test("self cannot immediately patch preferred name", async () => {
    session({ email: subject.email, employeeId: subject.id, role: "employee" });
    const res = await patchProfile(
      new NextRequest(new URL(`/api/employees/${subject.id}/profile`, "http://localhost:3000"), {
        method: "PATCH",
        body: JSON.stringify({ preferredName: "Tessa" }),
      }),
      { params: Promise.resolve({ id: String(subject.id) }) }
    );
    expect(res.status).toBe(403);

    const [updated] = await db
      .select({ preferredName: employees.preferredName })
      .from(employees)
      .where(eq(employees.id, subject.id));
    expect(updated.preferredName).toBe("Tess");
  });

  test("self can still inline-edit LinkedIn through the audit log", async () => {
    session({ email: subject.email, employeeId: subject.id, role: "employee" });
    const res = await patchProfile(
      new NextRequest(new URL(`/api/employees/${subject.id}/profile`, "http://localhost:3000"), {
        method: "PATCH",
        body: JSON.stringify({ linkedInUrl: "https://linkedin.com/in/tess" }),
      }),
      { params: Promise.resolve({ id: String(subject.id) }) }
    );
    expect(res.status).toBe(200);

    const logs = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, String(subject.id)));
    expect(logs.some((row) => row.action === "employee_updated")).toBe(true);
  });

  test("managers do not see pending profile-change values on the timeline", async () => {
    const [pending] = await db
      .insert(profileChangeRequests)
      .values({
        employeeId: subject.id,
        requestedById: subject.id,
        fieldGroup: "address",
        payload: { addressStreet1: "12 Secret Ave", addressCity: "Saskatoon" },
        status: "pending",
      })
      .returning({ id: profileChangeRequests.id });
    ids.changes.push(pending.id);

    const [approved] = await db
      .insert(profileChangeRequests)
      .values({
        employeeId: subject.id,
        requestedById: subject.id,
        fieldGroup: "preferred_name",
        payload: { preferredName: "Tessa" },
        status: "approved",
        reviewedAt: new Date(),
      })
      .returning({ id: profileChangeRequests.id });
    ids.changes.push(approved.id);

    const [rejected] = await db
      .insert(profileChangeRequests)
      .values({
        employeeId: subject.id,
        requestedById: subject.id,
        fieldGroup: "phone",
        payload: { mobilePhone: "555-0199" },
        status: "rejected",
        reviewedAt: new Date(),
      })
      .returning({ id: profileChangeRequests.id });
    ids.changes.push(rejected.id);

    const managerView = await getEmployeeTimeline({
      employeeId: subject.id,
      canViewCompensation: false,
      canViewDocuments: false,
      canViewStatusHistory: false,
      canViewTerminationDetails: false,
    });
    const changeEvents = managerView.filter((event) => event.kind === "profile_change");
    expect(changeEvents.some((event) => event.title.includes("requested"))).toBe(false);
    expect(changeEvents.some((event) => event.title.includes("rejected"))).toBe(false);
    expect(JSON.stringify(changeEvents)).not.toMatch(/Secret Ave|555-0199/);
    expect(changeEvents.some((event) => event.title === "Profile change approved")).toBe(true);
    expect(changeEvents.find((event) => event.title === "Profile change approved")?.detail).toBe(
      "approved · preferred name"
    );

    const selfView = await getEmployeeTimeline({
      employeeId: subject.id,
      canViewCompensation: false,
      canViewDocuments: false,
      canViewStatusHistory: false,
      canViewTerminationDetails: false,
      canSeeProfileChangePayload: true,
    });
    const selfChanges = selfView.filter((event) => event.kind === "profile_change");
    expect(selfChanges.some((event) => event.title === "Profile change requested")).toBe(true);
    expect(selfChanges.some((event) => event.title === "Profile change rejected")).toBe(true);
    expect(JSON.stringify(selfChanges)).toMatch(/Secret Ave/);
    expect(JSON.stringify(selfChanges)).not.toMatch(/sin|ssn|birthDate/i);
  });

  test("an outsider cannot patch another profile", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const res = await patchProfile(
      new NextRequest(new URL(`/api/employees/${subject.id}/profile`, "http://localhost:3000"), {
        method: "PATCH",
        body: JSON.stringify({ preferredName: "Nope" }),
      }),
      { params: Promise.resolve({ id: String(subject.id) }) }
    );
    expect([403, 404]).toContain(res.status);
  });
});
