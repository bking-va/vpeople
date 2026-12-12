import { NextRequest } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, inArray } from "drizzle-orm";
import {
  accessLevels,
  auditLogs,
  candidates,
  documents,
  employees,
  jobOpenings,
} from "@/lib/db/schema";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

import { auth } from "@/lib/auth";
import { GET as searchGet } from "@/app/api/search/route";
import { GET as careersGet } from "@/app/api/careers/openings/route";

const mockedAuth = auth as jest.MockedFunction<typeof auth>;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

function session(user: { email: string; employeeId: number; role: string }) {
  mockedAuth.mockResolvedValue({
    user: { ...user, name: user.email, id: `user-${user.employeeId}` },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  } as never);
}

describe("Global search ACL (Postgres)", () => {
  const runId = Date.now();
  const ids = {
    employees: [] as number[],
    openings: [] as number[],
    candidates: [] as number[],
    documents: [] as number[],
  };
  let admin: { id: number; email: string };
  let teammate: { id: number; email: string };
  let outsider: { id: number; email: string };
  let opening: { id: number };

  beforeAll(async () => {
    await db
      .insert(accessLevels)
      .values({
        name: `Search Admin ${runId}`,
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
        employeeNumber: `SRCH_ADM_${runId}`,
        firstName: "Search",
        lastName: "Admin",
        email: `search.admin.${runId}@vendasta.com`,
        hireDate: "2018-01-01",
        employmentStatus: "full_time",
        accessLevel: "full_admin",
        jobTitle: "VP People",
      })
      .returning();
    admin = adminRow;
    ids.employees.push(admin.id);

    const [teamRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `SRCH_TEAM_${runId}`,
        firstName: "Search",
        lastName: "Teammate",
        email: `search.team.${runId}@vendasta.com`,
        hireDate: "2021-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Engineer",
        managerId: admin.id,
      })
      .returning();
    teammate = teamRow;
    ids.employees.push(teammate.id);

    const [outRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `SRCH_OUT_${runId}`,
        firstName: "Search",
        lastName: "Outsider",
        email: `search.out.${runId}@vendasta.com`,
        hireDate: "2022-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Analyst",
      })
      .returning();
    outsider = outRow;
    ids.employees.push(outsider.id);

    const [hiddenRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `SRCH_HID_${runId}`,
        firstName: "Search",
        lastName: "Hiddenmail",
        email: `hidden.mail.${runId}@example.test`,
        hireDate: "2023-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Coordinator",
        managerId: admin.id,
      })
      .returning();
    ids.employees.push(hiddenRow.id);

    const [mgrRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `SRCH_MGR_${runId}`,
        firstName: "Search",
        lastName: "LineManager",
        email: `search.mgr.${runId}@vendasta.com`,
        hireDate: "2019-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Engineering Manager",
      })
      .returning();
    ids.employees.push(mgrRow.id);

    const [reportRow] = await db
      .insert(employees)
      .values({
        employeeNumber: `SRCH_RPT_${runId}`,
        firstName: "Search",
        lastName: "DirectReport",
        email: `search.report.${runId}@vendasta.com`,
        hireDate: "2024-01-01",
        employmentStatus: "full_time",
        accessLevel: "employee",
        jobTitle: "Associate",
        managerId: mgrRow.id,
      })
      .returning();
    ids.employees.push(reportRow.id);

    const [openRow] = await db
      .insert(jobOpenings)
      .values({
        title: `Search Opening ${runId}`,
        employmentType: "full_time",
        status: "open",
        hiringLeadId: admin.id,
        description: "Synthetic opening for search tests",
      })
      .returning();
    opening = openRow;
    ids.openings.push(opening.id);

    const [candRow] = await db
      .insert(candidates)
      .values({
        jobOpeningId: opening.id,
        firstName: "Search",
        lastName: `Candidate${runId}`,
        email: `search.candidate.${runId}@example.test`,
        stage: "new",
        source: "other",
      })
      .returning();
    ids.candidates.push(candRow.id);

    const [docRow] = await db
      .insert(documents)
      .values({
        employeeId: teammate.id,
        title: `Search Offer ${runId}`,
        category: "letter",
        status: "pending_signature",
        containsCompensation: true,
        uploadedBy: admin.id,
      })
      .returning();
    ids.documents.push(docRow.id);

    const [plainDoc] = await db
      .insert(documents)
      .values({
        employeeId: reportRow.id,
        title: `Search Handbook ${runId}`,
        category: "other",
        status: "signed",
        containsCompensation: false,
        restricted: false,
        uploadedBy: admin.id,
      })
      .returning();
    ids.documents.push(plainDoc.id);

    const [otherOpening] = await db
      .insert(jobOpenings)
      .values({
        title: `Search Other Opening ${runId}`,
        employmentType: "full_time",
        status: "open",
        hiringLeadId: outsider.id,
        description: "Synthetic opening owned by another lead",
      })
      .returning();
    ids.openings.push(otherOpening.id);

    const [otherCand] = await db
      .insert(candidates)
      .values({
        jobOpeningId: otherOpening.id,
        firstName: "Search",
        lastName: `OtherCand${runId}`,
        email: `search.othercand.${runId}@example.test`,
        stage: "new",
        source: "other",
      })
      .returning();
    ids.candidates.push(otherCand.id);
  });

  afterAll(async () => {
    if (ids.employees.length > 0) {
      await db.delete(auditLogs).where(inArray(auditLogs.employeeId, ids.employees));
    }
    for (const id of ids.documents) {
      await db.delete(documents).where(eq(documents.id, id));
    }
    for (const id of ids.candidates) {
      await db.delete(candidates).where(eq(candidates.id, id));
    }
    for (const id of ids.openings) {
      await db.delete(jobOpenings).where(eq(jobOpenings.id, id));
    }
    for (const id of ids.employees.reverse()) {
      await db.delete(employees).where(eq(employees.id, id));
    }
    await pool.end();
  });

  function searchRequest(q: string) {
    return new NextRequest(new URL(`/api/search?q=${encodeURIComponent(q)}`, "http://localhost:3000"));
  }

  test("an employee cannot search people outside their scope", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const res = await searchGet(searchRequest("Teammate"));
    expect(res.status).toBe(200);
    const body = await res.json();
    const peopleHrefs = (body.results as Array<{ type: string; href: string }>)
      .filter((row) => row.type === "person")
      .map((row) => row.href);
    expect(peopleHrefs).not.toContain(`/people/${teammate.id}`);
  });

  test("a manager can find a direct report by name", async () => {
    session({ email: admin.email, employeeId: admin.id, role: "full_admin" });
    const res = await searchGet(searchRequest("Teammate"));
    const body = await res.json();
    const hrefs = (body.results as Array<{ href: string }>).map((row) => row.href);
    expect(hrefs).toContain(`/people/${teammate.id}`);
  });

  test("candidate names are omitted without hiring access", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const res = await searchGet(searchRequest(`Candidate${runId}`));
    const body = await res.json();
    const candidatesHits = (body.results as Array<{ type: string }>).filter(
      (row) => row.type === "candidate"
    );
    expect(candidatesHits).toEqual([]);
  });

  test("hiring admins can jump to a candidate", async () => {
    session({ email: admin.email, employeeId: admin.id, role: "full_admin" });
    const res = await searchGet(searchRequest(`Candidate${runId}`));
    const body = await res.json();
    expect(
      (body.results as Array<{ type: string; href: string }>).some(
        (row) => row.type === "candidate" && row.href.startsWith("/hiring/candidates/")
      )
    ).toBe(true);
  });

  test("compensation letters stay out of search for employees who cannot view pay", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const res = await searchGet(searchRequest(`Search Offer ${runId}`));
    const body = await res.json();
    const docs = (body.results as Array<{ type: string; title: string }>).filter(
      (row) => row.type === "document"
    );
    expect(docs).toEqual([]);
  });

  test("personal emails are not an oracle for other viewers", async () => {
    session({ email: admin.email, employeeId: admin.id, role: "full_admin" });
    const res = await searchGet(searchRequest(`hidden.mail.${runId}`));
    const body = await res.json();
    const people = (body.results as Array<{ type: string; href: string }>).filter(
      (row) => row.type === "person"
    );
    expect(people.some((row) => row.href.startsWith("/people/"))).toBe(false);
  });

  test("managers cannot discover other employees' document titles", async () => {
    const [mgr] = await db
      .select({ id: employees.id, email: employees.email })
      .from(employees)
      .where(eq(employees.employeeNumber, `SRCH_MGR_${runId}`));
    session({ email: mgr.email, employeeId: mgr.id, role: "employee" });
    const res = await searchGet(searchRequest(`Search Handbook ${runId}`));
    const body = await res.json();
    const docs = (body.results as Array<{ type: string }>).filter((row) => row.type === "document");
    expect(docs).toEqual([]);
  });

  test("a hiring lead cannot search candidates on another lead's opening", async () => {
    session({ email: outsider.email, employeeId: outsider.id, role: "employee" });
    const own = await searchGet(searchRequest(`OtherCand${runId}`));
    const ownBody = await own.json();
    expect(
      (ownBody.results as Array<{ type: string }>).some((row) => row.type === "candidate")
    ).toBe(true);

    const other = await searchGet(searchRequest(`Candidate${runId}`));
    const otherBody = await other.json();
    expect(
      (otherBody.results as Array<{ type: string }>).some((row) => row.type === "candidate")
    ).toBe(false);
  });

  test("public careers listing is unchanged and has no applicant names", async () => {
    mockedAuth.mockResolvedValue(null as never);
    const res = await careersGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain(`Candidate${runId}`);
    expect(serialized).not.toContain(admin.email);
  });
});
