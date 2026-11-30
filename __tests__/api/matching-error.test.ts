jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => {
  const chain = {
    from: () => chain,
    leftJoin: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    limit: () => Promise.resolve([]),
    orderBy: () => Promise.resolve([]),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve([]).then(resolve),
  };
  return {
    db: {
      select: () => chain,
    },
  };
});

jest.mock("@/lib/matching/access", () => ({
  assertCanMatchJob: jest.fn(),
}));

jest.mock("@/lib/matching/search", () => ({
  presentableMatch: jest.fn((row: unknown) => row),
  runCandidateMatch: jest.fn(),
}));

import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { assertCanMatchJob } from "@/lib/matching/access";
import { runCandidateMatch } from "@/lib/matching/search";
import { POST, maxDuration } from "@/app/api/hiring/match/route";

describe("candidate matching POST errors", () => {
  const req = () =>
    new NextRequest(new URL("/api/hiring/match", "http://localhost:3000"), {
      method: "POST",
      body: JSON.stringify({ roleQuery: "Senior TypeScript engineer for a product team" }),
    });

  beforeEach(() => {
    jest.mocked(auth).mockResolvedValue({
      user: { email: "hr@vendasta.com" },
    } as never);
    jest.mocked(assertCanMatchJob).mockResolvedValue({
      ok: true,
      actor: {
        employeeId: 1,
        email: "hr@vendasta.com",
        accessLevel: "full_admin",
        canManageUsers: true,
        canManageAllHiring: true,
        allowed: true,
      },
      access: null,
    });
  });

  test("keeps maxDuration at 60", () => {
    expect(maxDuration).toBe(60);
  });

  test("returns 500 JSON when matching throws, without leaking applicant data", async () => {
    jest.mocked(runCandidateMatch).mockRejectedValue(
      new Error(
        'Failed query: select "candidate_id", "question", "answer" from "candidate_application_answers" where "candidate_id" in ($1, $2)\nparams: 101,102'
      )
    );
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);

    const res = await POST(req());
    const body = await res.json();
    const logged = spy.mock.calls.flat().map(String).join(" ");

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: "Matching failed. Please try again." });
    expect(JSON.stringify(body)).not.toMatch(/101|102|candidate_application_answers|params:/);
    expect(logged).toContain("Failed query:");
    expect(logged).not.toContain("params:");
    expect(logged).not.toContain("101");
    expect(logged).not.toContain("102");
    spy.mockRestore();
  });
});
