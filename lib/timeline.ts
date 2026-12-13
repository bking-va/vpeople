import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  compensationHistory,
  documents,
  employeeTasks,
  employees,
  employmentStatusHistory,
  jobHistory,
  profileChangeRequests,
} from "@/lib/db/schema";
import { formatEmploymentStatus } from "@/lib/utils/formatters";
import { redactTerminationDetails } from "@/lib/authz";
import { profileChangeEvents } from "@/lib/profile-changes";
import {
  compensationTimelineDetail,
  includeTimelineKind,
  mergeTimelineEvents,
  visibleTimelineTaskEvents,
  type TimelineEvent,
} from "@/lib/timeline-events";

export type { TimelineEvent, TimelineKind } from "@/lib/timeline-events";
export { compensationTimelineDetail, mergeTimelineEvents, visibleTimelineTaskEvents };

export async function getEmployeeTimeline(opts: {
  employeeId: number;
  canViewCompensation: boolean;
  canViewDocuments: boolean;
  canViewStatusHistory: boolean;
  canViewTerminationDetails: boolean;
  canSeeProfileChangePayload?: boolean;
}): Promise<TimelineEvent[]> {
  const [employee] = await db
    .select({
      hireDate: employees.hireDate,
      originalHireDate: employees.originalHireDate,
    })
    .from(employees)
    .where(eq(employees.id, opts.employeeId))
    .limit(1);
  if (!employee) return [];

  const events: TimelineEvent[] = [];
  if (employee.hireDate) {
    events.push({
      id: "hire",
      date: employee.hireDate,
      kind: "hire",
      title: "Hired",
      detail: employee.originalHireDate && employee.originalHireDate !== employee.hireDate
        ? `Original hire ${employee.originalHireDate}`
        : null,
    });
  }

  const jobs = await db
    .select()
    .from(jobHistory)
    .where(eq(jobHistory.employeeId, opts.employeeId))
    .orderBy(desc(jobHistory.effectiveDate));
  for (const row of jobs) {
    events.push({
      id: `job-${row.id}`,
      date: row.effectiveDate,
      kind: "job",
      title: row.jobTitle || "Job change",
      detail: row.comment,
    });
  }

  if (includeTimelineKind("status", opts)) {
    const statuses = await db
      .select()
      .from(employmentStatusHistory)
      .where(eq(employmentStatusHistory.employeeId, opts.employeeId))
      .orderBy(desc(employmentStatusHistory.effectiveDate));
    for (const row of statuses) {
      const visible = redactTerminationDetails(row, opts.canViewTerminationDetails);
      events.push({
        id: `status-${row.id}`,
        date: visible.effectiveDate,
        kind: "status",
        title: formatEmploymentStatus(visible.status),
        detail: visible.changeType?.replaceAll("_", " ") || visible.comment,
      });
    }
  }

  if (includeTimelineKind("compensation", opts)) {
    const comps = await db
      .select({
        id: compensationHistory.id,
        effectiveDate: compensationHistory.effectiveDate,
        payType: compensationHistory.payType,
        changeReason: compensationHistory.changeReason,
      })
      .from(compensationHistory)
      .where(eq(compensationHistory.employeeId, opts.employeeId));
    for (const row of comps) {
      events.push({
        id: `comp-${row.id}`,
        date: row.effectiveDate,
        kind: "compensation",
        title: "Compensation change",
        detail: compensationTimelineDetail({
          canViewCompensation: true,
          payType: row.payType,
          changeReason: row.changeReason,
        }),
      });
    }
  }

  if (includeTimelineKind("document", opts)) {
    const docs = await db
      .select({
        id: documents.id,
        title: documents.title,
        status: documents.status,
        createdAt: documents.createdAt,
        signedAt: documents.signedAt,
      })
      .from(documents)
      .where(eq(documents.employeeId, opts.employeeId));
    for (const row of docs) {
      events.push({
        id: `doc-${row.id}`,
        date: row.createdAt.toISOString().slice(0, 10),
        kind: "document",
        title: row.title,
        detail: row.status.replaceAll("_", " "),
      });
      if (row.signedAt) {
        events.push({
          id: `sign-${row.id}`,
          date: row.signedAt.toISOString().slice(0, 10),
          kind: "signature",
          title: `Signed: ${row.title}`,
          detail: null,
        });
      }
    }
  }

  const tasks = await db
    .select({
      id: employeeTasks.id,
      title: employeeTasks.title,
      status: employeeTasks.status,
      dueDate: employeeTasks.dueDate,
      createdAt: employeeTasks.createdAt,
      offboardingKind: employeeTasks.offboardingKind,
    })
    .from(employeeTasks)
    .where(eq(employeeTasks.employeeId, opts.employeeId));
  events.push(
    ...visibleTimelineTaskEvents(tasks, opts.canViewTerminationDetails)
  );

  const profileChanges = await db
    .select({
      id: profileChangeRequests.id,
      fieldGroup: profileChangeRequests.fieldGroup,
      status: profileChangeRequests.status,
      payload: profileChangeRequests.payload,
      createdAt: profileChangeRequests.createdAt,
      reviewedAt: profileChangeRequests.reviewedAt,
    })
    .from(profileChangeRequests)
    .where(eq(profileChangeRequests.employeeId, opts.employeeId));
  events.push(
    ...profileChangeEvents(profileChanges, {
      canSeePayload: opts.canSeeProfileChangePayload === true,
    })
  );

  return mergeTimelineEvents(events);
}
