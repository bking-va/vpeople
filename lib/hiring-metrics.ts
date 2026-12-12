import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates, employees, jobOpenings, offerLetters } from "@/lib/db/schema";
import {
  averageDays,
  STALE_NEW_APPLICANT_HOURS,
  timeToFillDays,
  timeToHireDays,
  trueTimeToFillDays,
} from "@/lib/pipeline-stages";

export async function hiringTimeMetrics() {
  const rows = await db
    .select({
      appliedAt: candidates.appliedAt,
      offerSignedAt: offerLetters.signedAt,
      openDate: jobOpenings.openDate,
      hireDate: employees.hireDate,
    })
    .from(candidates)
    .leftJoin(offerLetters, eq(offerLetters.candidateId, candidates.id))
    .leftJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id))
    .leftJoin(employees, eq(candidates.employeeId, employees.id));

  const hire = averageDays(
    rows.map((row) =>
      timeToHireDays({ appliedAt: row.appliedAt, offerSignedAt: row.offerSignedAt })
    )
  );
  const fill = averageDays(
    rows.map((row) =>
      timeToFillDays({ jobOpenedOn: row.openDate, offerSignedAt: row.offerSignedAt })
    )
  );
  const trueFill = averageDays(
    rows.map((row) =>
      trueTimeToFillDays({ jobOpenedOn: row.openDate, hireDate: row.hireDate })
    )
  );
  return { timeToHire: hire, timeToFill: fill, trueTimeToFill: trueFill };
}

export async function staleNewApplicantsForLead(hiringLeadId: number, now = new Date()) {
  const cutoff = new Date(now.getTime() - STALE_NEW_APPLICANT_HOURS * 60 * 60 * 1000);
  const rows = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      appliedAt: candidates.appliedAt,
      jobOpeningId: candidates.jobOpeningId,
      jobTitle: jobOpenings.title,
      stage: candidates.stage,
      bambooStatusLabel: candidates.bambooStatusLabel,
    })
    .from(candidates)
    .innerJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id))
    .where(
      sql`${jobOpenings.hiringLeadId} = ${hiringLeadId}
        and ${candidates.appliedAt} <= ${cutoff}
        and (
          ${candidates.stage} = 'new'
          or lower(coalesce(${candidates.bambooStatusLabel}, '')) = 'new'
        )`
    );
  return rows;
}

export async function hiringLeadOpenings(hiringLeadId: number) {
  return db
    .select({
      id: jobOpenings.id,
      title: jobOpenings.title,
      status: jobOpenings.status,
      rfrNumber: jobOpenings.rfrNumber,
      internalJobCode: jobOpenings.internalJobCode,
      openDate: jobOpenings.openDate,
    })
    .from(jobOpenings)
    .where(eq(jobOpenings.hiringLeadId, hiringLeadId));
}
