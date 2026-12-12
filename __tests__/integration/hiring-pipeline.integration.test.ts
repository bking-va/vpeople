import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import {
  candidates,
  interviewScorecards,
  jobOpenings,
  pipelineStages,
} from "@/lib/db/schema";
import { seedPipelineStages } from "@/lib/seed-pipeline-stages";
import { BAMBOO_PIPELINE_STAGE_LABELS } from "@/lib/pipeline-stages";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

describe("Hiring pipeline (Postgres)", () => {
  const runId = Date.now();
  const ids = { openings: [] as number[], candidates: [] as number[], scorecards: [] as number[] };

  afterAll(async () => {
    try {
      for (const id of ids.scorecards) {
        await db.delete(interviewScorecards).where(eq(interviewScorecards.id, id));
      }
      for (const id of ids.candidates) {
        await db.delete(candidates).where(eq(candidates.id, id));
      }
      for (const id of ids.openings) {
        await db.delete(jobOpenings).where(eq(jobOpenings.id, id));
      }
    } finally {
      await pool.end();
    }
  });

  test("seeds Bamboo labels exactly once and stores RFR on a synthetic opening", async () => {
    const first = await seedPipelineStages(db);
    const second = await seedPipelineStages(db);
    expect(second.inserted).toBe(0);
    expect(first.inserted + first.skipped).toBe(BAMBOO_PIPELINE_STAGE_LABELS.length);

    const [typo] = await db
      .select({ label: pipelineStages.label })
      .from(pipelineStages)
      .where(eq(pipelineStages.label, "Talent Acquistion Lead Review"));
    expect(typo?.label).toBe("Talent Acquistion Lead Review");

    const [opening] = await db
      .insert(jobOpenings)
      .values({
        title: `Pipeline Role ${runId}`,
        employmentType: "full_time",
        status: "open",
        rfrNumber: `RFR-${runId}`,
        internalJobCode: `IJC-${runId}`,
        interviewGuideUrl: "https://example.test/guide",
      })
      .returning();
    ids.openings.push(opening.id);
    expect(opening.rfrNumber).toBe(`RFR-${runId}`);

    const [copy] = await db
      .insert(jobOpenings)
      .values({
        title: `${opening.title} (copy)`,
        employmentType: opening.employmentType,
        status: "draft",
        rfrNumber: opening.rfrNumber,
        internalJobCode: opening.internalJobCode,
        interviewGuideUrl: opening.interviewGuideUrl,
      })
      .returning();
    ids.openings.push(copy.id);
    expect(copy.status).toBe("draft");

    const [candidate] = await db
      .insert(candidates)
      .values({
        jobOpeningId: opening.id,
        firstName: "Pat",
        lastName: "Applicant",
        email: `pat.applicant.${runId}@example.test`,
        stage: "new",
      })
      .returning();
    ids.candidates.push(candidate.id);

    const [scorecard] = await db
      .insert(interviewScorecards)
      .values({
        candidateId: candidate.id,
        overallScore: 4,
        recommendation: "advance",
        notes: "synthetic fixture",
      })
      .returning();
    ids.scorecards.push(scorecard.id);
    expect(scorecard.overallScore).toBe(4);
  });
});
