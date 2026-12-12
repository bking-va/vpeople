import {
  canViewPrivateDocuments,
  isVendastaWorkEmail,
  type AccessLevel,
} from "@/lib/authz";
import { employeeDisplayName } from "@/lib/org-chart";

export type SearchResultType =
  | "person"
  | "opening"
  | "candidate"
  | "document"
  | "report"
  | "page";

export type SearchHit = {
  type: SearchResultType;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
};

export type SearchViewerFlags = {
  canSearchCandidates: boolean;
  canViewReports: boolean;
  canManageUsers: boolean;
  isFullAdmin: boolean;
};

export type NavCommand = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  keywords: string[];
  group: "people" | "time" | "work" | "insights" | "admin";
  requires?: "reports" | "admin" | "hiring";
};

export const NAV_COMMANDS: NavCommand[] = [
  {
    id: "page-home",
    title: "Home",
    subtitle: "Dashboard",
    href: "/",
    keywords: ["home", "dashboard"],
    group: "people",
  },
  {
    id: "page-people",
    title: "People",
    subtitle: "Employee list",
    href: "/people",
    keywords: ["people", "employees", "directory", "staff"],
    group: "people",
  },
  {
    id: "page-directory",
    title: "Directory",
    subtitle: "Table view",
    href: "/people/directory",
    keywords: ["directory", "table", "list"],
    group: "people",
  },
  {
    id: "page-org-chart",
    title: "Org Chart",
    subtitle: "Reporting structure",
    href: "/org-chart",
    keywords: ["org", "chart", "organization", "hierarchy"],
    group: "people",
  },
  {
    id: "page-seats",
    title: "Seats",
    subtitle: "Accountability chart",
    href: "/seats",
    keywords: ["seats", "accountability"],
    group: "people",
  },
  {
    id: "page-time-off",
    title: "Time Off",
    subtitle: "Balances and requests",
    href: "/time-off",
    keywords: ["time", "off", "pto", "vacation", "leave"],
    group: "time",
  },
  {
    id: "page-time-tracking",
    title: "Time Tracking",
    subtitle: "Clock and timesheets",
    href: "/time-tracking",
    keywords: ["time", "tracking", "timesheet", "clock"],
    group: "time",
  },
  {
    id: "page-hiring",
    title: "Hiring",
    subtitle: "Openings and candidates",
    href: "/hiring",
    keywords: ["hiring", "jobs", "recruiting", "ats", "candidates"],
    group: "work",
  },
  {
    id: "page-tasks",
    title: "Tasks",
    subtitle: "Onboarding and offboarding",
    href: "/tasks",
    keywords: ["tasks", "onboarding", "offboarding", "checklist"],
    group: "work",
  },
  {
    id: "page-onboarding",
    title: "Onboarding",
    subtitle: "New hire tasks",
    href: "/onboarding",
    keywords: ["onboarding", "new hire"],
    group: "work",
  },
  {
    id: "page-offboarding",
    title: "Offboarding",
    subtitle: "Leaver tasks",
    href: "/offboarding",
    keywords: ["offboarding", "termination", "leaver"],
    group: "work",
  },
  {
    id: "page-files",
    title: "Files",
    subtitle: "Company files",
    href: "/files",
    keywords: ["files", "documents"],
    group: "work",
  },
  {
    id: "page-training",
    title: "Training",
    subtitle: "Courses",
    href: "/training",
    keywords: ["training", "lms", "courses"],
    group: "work",
  },
  {
    id: "page-assets",
    title: "Assets",
    subtitle: "Assigned equipment",
    href: "/assets",
    keywords: ["assets", "laptop", "equipment"],
    group: "work",
  },
  {
    id: "page-reports",
    title: "Reports",
    subtitle: "HR analytics",
    href: "/reports",
    keywords: ["reports", "analytics", "headcount"],
    group: "insights",
    requires: "reports",
  },
  {
    id: "page-enps",
    title: "eNPS",
    subtitle: "Surveys",
    href: "/enps",
    keywords: ["enps", "survey"],
    group: "insights",
    requires: "reports",
  },
  {
    id: "page-settings",
    title: "Settings",
    subtitle: "Access, workflows, fields",
    href: "/settings",
    keywords: ["settings", "admin", "access"],
    group: "admin",
    requires: "admin",
  },
  {
    id: "page-admin",
    title: "Admin",
    subtitle: "Org lists",
    href: "/admin",
    keywords: ["admin", "departments", "locations"],
    group: "admin",
    requires: "admin",
  },
];

export const REPORT_COMMANDS: Array<{
  id: string;
  title: string;
  subtitle: string;
  href: string;
  keywords: string[];
}> = [
  {
    id: "report-headcount",
    title: "Headcount",
    subtitle: "Standard report",
    href: "/reports/headcount",
    keywords: ["headcount", "employees", "count"],
  },
  {
    id: "report-turnover",
    title: "Turnover",
    subtitle: "Standard report",
    href: "/reports/turnover",
    keywords: ["turnover", "terminations"],
  },
  {
    id: "report-additions",
    title: "New hires",
    subtitle: "Additions / terminations",
    href: "/reports/standard?type=additions",
    keywords: ["hires", "additions", "new"],
  },
  {
    id: "report-time-off-balances",
    title: "Time-off balances",
    subtitle: "Standard report",
    href: "/reports/standard?type=time-off-balances",
    keywords: ["time off", "balances", "pto", "liability"],
  },
  {
    id: "report-custom",
    title: "Custom report builder",
    subtitle: "Choose fields",
    href: "/reports/custom",
    keywords: ["custom", "builder", "export"],
  },
];

export function normalizeSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ").slice(0, 80);
}

export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeSearchQuery(query).toLowerCase();
  if (!normalized) return [];
  return normalized.split(" ").filter((token) => token.length > 0);
}

export function textMatchesQuery(text: string | null | undefined, query: string): boolean {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return false;
  const haystack = (text || "").toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

export function scoreMatch(text: string | null | undefined, query: string): number {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return 0;
  const haystack = (text || "").toLowerCase();
  if (!haystack) return 0;
  let score = 0;
  const joined = tokenizeQuery(query).join(" ");
  if (haystack === joined) score += 100;
  else if (haystack.startsWith(joined)) score += 60;
  else if (haystack.includes(joined)) score += 40;
  for (const token of tokens) {
    if (haystack === token) score += 20;
    else if (haystack.startsWith(token)) score += 12;
    else if (haystack.includes(token)) score += 6;
  }
  return score;
}

export function personSearchTitle(emp: {
  firstName: string;
  lastName: string;
  preferredName: string | null;
}): string {
  return employeeDisplayName(emp);
}

export function commandMatchesQuery(command: { title: string; keywords: string[] }, query: string): boolean {
  if (!normalizeSearchQuery(query)) return true;
  if (textMatchesQuery(command.title, query)) return true;
  return command.keywords.some((keyword) => textMatchesQuery(keyword, query));
}

export function visibleNavCommands(
  flags: SearchViewerFlags,
  query: string
): SearchHit[] {
  return NAV_COMMANDS.filter((command) => {
    if (command.requires === "reports" && !flags.canViewReports) return false;
    if (command.requires === "admin" && !flags.canManageUsers && !flags.isFullAdmin) {
      return false;
    }
    if (command.requires === "hiring" && !flags.canSearchCandidates) return false;
    return commandMatchesQuery(command, query);
  }).map((command) => ({
    type: "page" as const,
    id: command.id,
    title: command.title,
    subtitle: command.subtitle,
    href: command.href,
  }));
}

export function visibleReportCommands(flags: SearchViewerFlags, query: string): SearchHit[] {
  if (!flags.canViewReports) return [];
  return REPORT_COMMANDS.filter((command) => commandMatchesQuery(command, query)).map(
    (command) => ({
      type: "report" as const,
      id: command.id,
      title: command.title,
      subtitle: command.subtitle,
      href: command.href,
    })
  );
}

export function rankHits(hits: SearchHit[], query: string): SearchHit[] {
  return [...hits].sort((a, b) => {
    const scoreB = scoreMatch(`${b.title} ${b.subtitle || ""}`, query);
    const scoreA = scoreMatch(`${a.title} ${a.subtitle || ""}`, query);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.title.localeCompare(b.title);
  });
}

export const SEARCH_LIMIT_PER_TYPE = 8;
export const SEARCH_MIN_QUERY_LENGTH = 2;

/** Directory search may match an email only when it is already visible. */
export function personEmailIsSearchable(
  email: string | null | undefined,
  opts: { isSelf: boolean }
): boolean {
  if (!email) return false;
  return isVendastaWorkEmail(email) || opts.isSelf;
}

/** Same gate as the profile Documents tab: self, HR, or full admin. */
export function documentMetadataSearchable(opts: {
  isViewingSelf: boolean;
  canManageUsers: boolean;
  accessLevel: AccessLevel;
}): boolean {
  return canViewPrivateDocuments(opts);
}

export function candidatesVisibleInSearch<T extends { jobOpeningId: number | null }>(
  rows: T[],
  visible: Set<number> | "all"
): T[] {
  if (visible === "all") return rows;
  return rows.filter((row) => row.jobOpeningId != null && visible.has(row.jobOpeningId));
}
