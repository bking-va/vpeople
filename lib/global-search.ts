import { and, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  candidates,
  departments,
  documents,
  employees,
  jobOpenings,
} from "@/lib/db/schema";
import {
  canViewIssuedLetterBody,
  isFullAdmin,
  VENDASTA_WORK_EMAIL_DOMAIN,
  visibleDirectoryEmail,
  type AccessLevel,
} from "@/lib/authz";
import { hiringAccessForEmail } from "@/lib/hiring-access";
import {
  applicantJobIdsVisibleToMatcher,
  matchingActorForEmail,
} from "@/lib/matching/access";
import {
  employeeInScope,
  scopedEmployeeIds,
  type EmployeeScopeViewer,
} from "@/lib/employee-scope";
import { getUserPermissionsByEmployeeId } from "@/lib/permissions";
import {
  SEARCH_LIMIT_PER_TYPE,
  SEARCH_MIN_QUERY_LENGTH,
  candidatesVisibleInSearch,
  documentMetadataSearchable,
  normalizeSearchQuery,
  personSearchTitle,
  rankHits,
  visibleNavCommands,
  visibleReportCommands,
  type SearchHit,
  type SearchViewerFlags,
} from "@/lib/search";

export type GlobalSearchViewer = EmployeeScopeViewer & {
  email: string;
  accessLevel: AccessLevel;
};

function likePattern(query: string): string {
  const trimmed = normalizeSearchQuery(query).replace(/[%_\\]/g, " ").trim();
  return `%${trimmed}%`;
}

export async function runGlobalSearch(opts: {
  query: string;
  viewer: GlobalSearchViewer;
}): Promise<SearchHit[]> {
  const query = normalizeSearchQuery(opts.query);
  if (query.length < SEARCH_MIN_QUERY_LENGTH) {
    return visibleNavCommands(await searchFlags(opts.viewer), query);
  }

  const flags = await searchFlags(opts.viewer);
  const allowed = await scopedEmployeeIds(opts.viewer);
  const pattern = likePattern(query);
  const authorizedCandidateJobs = flags.canSearchCandidates
    ? await authorizedCandidateJobIds(opts.viewer.email)
    : null;

  const [people, openings, docs, candidateHits] = await Promise.all([
    searchPeople(pattern, allowed, opts.viewer.employeeId),
    searchOpenings(pattern, flags.canSearchCandidates),
    searchDocuments(pattern, allowed, opts.viewer),
    authorizedCandidateJobs != null
      ? searchCandidates(pattern, authorizedCandidateJobs)
      : Promise.resolve([] as SearchHit[]),
  ]);

  const pages = visibleNavCommands(flags, query);
  const reports = visibleReportCommands(flags, query);

  return rankHits(
    [...pages, ...people, ...openings, ...candidateHits, ...docs, ...reports],
    query
  ).slice(0, 30);
}

async function searchFlags(viewer: GlobalSearchViewer): Promise<SearchViewerFlags> {
  const hiring = await hiringAccessForEmail(viewer.email);
  const isAdmin = isFullAdmin(viewer.accessLevel);
  return {
    canSearchCandidates: hiring.allowed,
    canViewReports: isAdmin || viewer.canManageUsers === true,
    canManageUsers: viewer.canManageUsers === true,
    isFullAdmin: isAdmin,
  };
}

async function searchPeople(
  pattern: string,
  allowed: Set<number> | "all",
  viewerId: number
): Promise<SearchHit[]> {
  const rows = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      email: employees.email,
      jobTitle: employees.jobTitle,
      department: departments.name,
    })
    .from(employees)
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(
      or(
        ilike(employees.firstName, pattern),
        ilike(employees.lastName, pattern),
        ilike(employees.preferredName, pattern),
        and(
          ilike(employees.email, pattern),
          or(
            sql`lower(split_part(${employees.email}, '@', 2)) = ${VENDASTA_WORK_EMAIL_DOMAIN}`,
            eq(employees.id, viewerId)
          )
        ),
        ilike(employees.jobTitle, pattern),
        ilike(employees.employeeNumber, pattern)
      )
    )
    .limit(40);

  return rows
    .filter((row) => employeeInScope(row.id, allowed))
    .slice(0, SEARCH_LIMIT_PER_TYPE)
    .map((row) => {
      const workEmail = visibleDirectoryEmail(row.email, { isSelf: row.id === viewerId });
      const subtitleParts = [row.jobTitle, row.department, workEmail].filter(Boolean);
      return {
        type: "person" as const,
        id: `person-${row.id}`,
        title: personSearchTitle(row),
        subtitle: subtitleParts.join(" · ") || null,
        href: `/people/${row.id}`,
      };
    });
}

async function searchOpenings(
  pattern: string,
  canSeeHiringLead: boolean
): Promise<SearchHit[]> {
  const rows = await db
    .select({
      id: jobOpenings.id,
      title: jobOpenings.title,
      status: jobOpenings.status,
      employmentType: jobOpenings.employmentType,
      hiringLeadId: jobOpenings.hiringLeadId,
      department: departments.name,
      leadFirst: employees.firstName,
      leadLast: employees.lastName,
    })
    .from(jobOpenings)
    .leftJoin(departments, eq(jobOpenings.departmentId, departments.id))
    .leftJoin(employees, eq(jobOpenings.hiringLeadId, employees.id))
    .where(or(ilike(jobOpenings.title, pattern), ilike(departments.name, pattern)))
    .limit(SEARCH_LIMIT_PER_TYPE);

  return rows.map((row) => {
    const subtitleParts = [row.status, row.department, row.employmentType];
    if (canSeeHiringLead && row.leadFirst) {
      subtitleParts.push(`${row.leadFirst} ${row.leadLast}`);
    }
    return {
      type: "opening" as const,
      id: `opening-${row.id}`,
      title: row.title,
      subtitle: subtitleParts.filter(Boolean).join(" · ") || null,
      href: `/hiring/openings/${row.id}`,
    };
  });
}

async function authorizedCandidateJobIds(
  viewerEmail: string
): Promise<Set<number> | "all" | null> {
  const actor = await matchingActorForEmail(viewerEmail);
  if (!actor?.allowed) return null;
  return applicantJobIdsVisibleToMatcher(actor);
}

async function searchCandidates(
  pattern: string,
  authorizedJobIds: Set<number> | "all"
): Promise<SearchHit[]> {
  if (authorizedJobIds !== "all" && authorizedJobIds.size === 0) return [];

  const nameMatch = or(
    ilike(candidates.firstName, pattern),
    ilike(candidates.lastName, pattern),
    ilike(jobOpenings.title, pattern)
  );
  const scoped =
    authorizedJobIds === "all"
      ? nameMatch
      : and(nameMatch, inArray(candidates.jobOpeningId, [...authorizedJobIds]));

  const rows = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      jobOpeningId: candidates.jobOpeningId,
      jobTitle: jobOpenings.title,
      stage: candidates.stage,
    })
    .from(candidates)
    .innerJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id))
    .where(scoped)
    .limit(SEARCH_LIMIT_PER_TYPE);

  return candidatesVisibleInSearch(rows, authorizedJobIds).map((row) => ({
    type: "candidate" as const,
    id: `candidate-${row.id}`,
    title: `${row.firstName} ${row.lastName}`,
    subtitle: [row.jobTitle, row.stage].filter(Boolean).join(" · ") || null,
    href: `/hiring/candidates/${row.id}`,
  }));
}

async function searchDocuments(
  pattern: string,
  allowed: Set<number> | "all",
  viewer: GlobalSearchViewer
): Promise<SearchHit[]> {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      category: documents.category,
      employeeId: documents.employeeId,
      containsCompensation: documents.containsCompensation,
      employeeFirst: employees.firstName,
      employeeLast: employees.lastName,
    })
    .from(documents)
    .innerJoin(employees, eq(documents.employeeId, employees.id))
    .where(ilike(documents.title, pattern))
    .limit(40);

  return rows
    .filter((row) => {
      if (!employeeInScope(row.employeeId, allowed)) return false;
      const isSelf = row.employeeId === viewer.employeeId;
      if (
        !documentMetadataSearchable({
          isViewingSelf: isSelf,
          canManageUsers: Boolean(viewer.canManageUsers),
          accessLevel: viewer.accessLevel,
        })
      ) {
        return false;
      }
      if (
        !canViewIssuedLetterBody({
          isRecipient: isSelf,
          containsCompensation: row.containsCompensation,
          canViewCompensation: Boolean(viewer.canViewCompensation),
        })
      ) {
        return false;
      }
      return true;
    })
    .slice(0, SEARCH_LIMIT_PER_TYPE)
    .map((row) => ({
      type: "document" as const,
      id: `document-${row.id}`,
      title: row.title,
      subtitle: `${row.employeeFirst} ${row.employeeLast} · ${row.category}`,
      href: `/people/${row.employeeId}?tab=documents`,
    }));
}

export async function searchViewerFromSession(session: {
  user?: {
    email?: string | null;
    employeeId?: number | null;
  };
}): Promise<GlobalSearchViewer | null> {
  const employeeId = session.user?.employeeId;
  const email = session.user?.email;
  if (!employeeId || !email) return null;

  const [actor] = await db
    .select({
      id: employees.id,
      email: employees.email,
      accessLevel: employees.accessLevel,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!actor) return null;

  const permissions = await getUserPermissionsByEmployeeId(actor.id);

  return {
    employeeId: actor.id,
    email: actor.email,
    accessLevel: actor.accessLevel,
    canManageUsers: permissions.canManageUsers,
    canViewCompensation: permissions.canViewCompensation,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  };
}
