import {
  NAV_COMMANDS,
  candidatesVisibleInSearch,
  commandMatchesQuery,
  documentMetadataSearchable,
  normalizeSearchQuery,
  personEmailIsSearchable,
  personSearchTitle,
  rankHits,
  scoreMatch,
  textMatchesQuery,
  tokenizeQuery,
  visibleNavCommands,
  visibleReportCommands,
  type SearchHit,
  type SearchViewerFlags,
} from "@/lib/search";

const employeeFlags: SearchViewerFlags = {
  canSearchCandidates: false,
  canViewReports: false,
  canManageUsers: false,
  isFullAdmin: false,
};

const adminFlags: SearchViewerFlags = {
  canSearchCandidates: true,
  canViewReports: true,
  canManageUsers: true,
  isFullAdmin: true,
};

describe("search matching", () => {
  test("tokenizes and matches case-insensitively", () => {
    expect(tokenizeQuery("  Ada  Lovelace ")).toEqual(["ada", "lovelace"]);
    expect(textMatchesQuery("Ada Lovelace", "ada")).toBe(true);
    expect(textMatchesQuery("Ada Lovelace", "ADA LOVE")).toBe(true);
    expect(textMatchesQuery("Ada Lovelace", "grace")).toBe(false);
  });

  test("ranks closer titles higher", () => {
    const hits: SearchHit[] = [
      { type: "person", id: "2", title: "Jordan Lee", subtitle: "Engineer", href: "/people/2" },
      { type: "person", id: "1", title: "Ada Lovelace", subtitle: "Engineer", href: "/people/1" },
    ];
    expect(rankHits(hits, "ada")[0].title).toBe("Ada Lovelace");
    expect(scoreMatch("Ada Lovelace", "ada lovelace")).toBeGreaterThan(
      scoreMatch("Jordan Lee", "ada lovelace")
    );
  });

  test("uses preferred name for person titles", () => {
    expect(
      personSearchTitle({ firstName: "Ada", lastName: "Lovelace", preferredName: "A.L." })
    ).toBe("A.L. Lovelace");
  });

  test("caps query length", () => {
    expect(normalizeSearchQuery("a".repeat(200)).length).toBe(80);
  });
});

describe("command visibility", () => {
  test("employees do not see reports or settings", () => {
    const pages = visibleNavCommands(employeeFlags, "");
    const hrefs = pages.map((page) => page.href);
    expect(hrefs).toContain("/people");
    expect(hrefs).not.toContain("/reports");
    expect(hrefs).not.toContain("/settings");
    expect(visibleReportCommands(employeeFlags, "headcount")).toEqual([]);
  });

  test("admins see reports matching the query", () => {
    const reports = visibleReportCommands(adminFlags, "headcount");
    expect(reports.map((row) => row.href)).toContain("/reports/headcount");
    const settings = visibleNavCommands(adminFlags, "settings");
    expect(settings.some((row) => row.href === "/settings")).toBe(true);
  });

  test("every nav command has a path inside vPeople", () => {
    for (const command of NAV_COMMANDS) {
      expect(command.href.startsWith("/")).toBe(true);
    }
  });

  test("personal emails are not searchable except for self", () => {
    expect(
      personEmailIsSearchable("ada@example.test", { isSelf: false })
    ).toBe(false);
    expect(personEmailIsSearchable("ada@example.test", { isSelf: true })).toBe(true);
    expect(
      personEmailIsSearchable("ada@vendasta.com", { isSelf: false })
    ).toBe(true);
  });

  test("document search uses the same gate as the profile Documents tab", () => {
    expect(
      documentMetadataSearchable({
        isViewingSelf: false,
        canManageUsers: false,
        accessLevel: "employee",
      })
    ).toBe(false);
    expect(
      documentMetadataSearchable({
        isViewingSelf: false,
        canManageUsers: false,
        accessLevel: "global_view",
      })
    ).toBe(false);
    expect(
      documentMetadataSearchable({
        isViewingSelf: true,
        canManageUsers: false,
        accessLevel: "employee",
      })
    ).toBe(true);
  });

  test("hiring leads only see candidates on their own openings", () => {
    const rows = [
      { id: 1, jobOpeningId: 10 },
      { id: 2, jobOpeningId: 20 },
      { id: 3, jobOpeningId: null },
    ];
    expect(candidatesVisibleInSearch(rows, new Set([10])).map((row) => row.id)).toEqual([1]);
    expect(candidatesVisibleInSearch(rows, new Set()).map((row) => row.id)).toEqual([]);
    expect(candidatesVisibleInSearch(rows, "all").map((row) => row.id)).toEqual([1, 2, 3]);
  });

  test("keyword matching finds hiring from recruiting", () => {
    expect(commandMatchesQuery({ title: "Hiring", keywords: ["recruiting"] }, "recruit")).toBe(
      true
    );
  });
});
