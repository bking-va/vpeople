import { NextRequest } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import {
  accessLevels,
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
  });

  afterAll(async () => {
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
