/**
 * Search API must require a session and must not include candidate
 * names unless hiring access is granted. Fixtures are synthetic.
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/global-search", () => ({
  searchViewerFromSession: jest.fn(),
  runGlobalSearch: jest.fn(),
}));

import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { runGlobalSearch, searchViewerFromSession } from "@/lib/global-search";
import { GET } from "@/app/api/search/route";

const mockedAuth = auth as jest.MockedFunction<typeof auth>;
const mockedViewer = searchViewerFromSession as jest.MockedFunction<
  typeof searchViewerFromSession
>;
const mockedSearch = runGlobalSearch as jest.MockedFunction<typeof runGlobalSearch>;

function request(query = "ada") {
  return new NextRequest(new URL(`/api/search?q=${query}`, "http://localhost:3000"));
}

describe("GET /api/search", () => {
  beforeEach(() => {
    mockedAuth.mockReset();
    mockedViewer.mockReset();
    mockedSearch.mockReset();
  });

  test("returns 401 without a session", async () => {
    mockedAuth.mockResolvedValue(null as never);
    const res = await GET(request());
    expect(res.status).toBe(401);
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  test("returns 401 when the session is not bound to an employee", async () => {
    mockedAuth.mockResolvedValue({ user: { email: "x@vendasta.com" } } as never);
    mockedViewer.mockResolvedValue(null);
    const res = await GET(request());
    expect(res.status).toBe(401);
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  test("returns search hits for an authenticated employee", async () => {
    mockedAuth.mockResolvedValue({
      user: { email: "ada@vendasta.com", employeeId: 11 },
    } as never);
    mockedViewer.mockResolvedValue({
      employeeId: 11,
      email: "ada@vendasta.com",
      accessLevel: "employee",
      canManageUsers: false,
      canViewCompensation: false,
    } as never);
    mockedSearch.mockResolvedValue([
      {
        type: "person",
        id: "person-11",
        title: "Ada Lovelace",
        subtitle: "Engineer",
        href: "/people/11",
      },
    ]);

    const res = await GET(request("ada"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toEqual([
      {
        type: "person",
        id: "person-11",
        title: "Ada Lovelace",
        subtitle: "Engineer",
        href: "/people/11",
      },
    ]);
  });
});
