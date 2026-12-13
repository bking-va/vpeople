import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { candidates, jobOpenings, pipelineStages } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";
import {
  applicantJobIdsVisibleToMatcher,
  matchingActorForEmail,
} from "@/lib/matching/access";
import { candidatesVisibleOnBoard } from "@/lib/hiring-board-scope";
import { HiringPipelineBoard } from "@/components/hiring-pipeline-board";

export default async function HiringBoardPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/auth/signin");
  }
  const actor = await matchingActorForEmail(session.user.email);
  if (!actor?.allowed) {
    redirect("/hiring");
  }

  const stages = await db
    .select({ id: pipelineStages.id, label: pipelineStages.label })
    .from(pipelineStages)
    .orderBy(asc(pipelineStages.sortOrder), asc(pipelineStages.label));

  const newStage = stages.find((stage) => stage.label === "New");
  const visible = await applicantJobIdsVisibleToMatcher(actor);
  const fetched = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      pipelineStageId: candidates.pipelineStageId,
      stage: candidates.stage,
      jobTitle: jobOpenings.title,
      jobOpeningId: candidates.jobOpeningId,
    })
    .from(candidates)
    .leftJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id));

  const rows = candidatesVisibleOnBoard(fetched, visible).map((row) => ({
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    jobTitle: row.jobTitle,
    stage: row.stage,
    pipelineStageId: row.pipelineStageId ?? newStage?.id ?? null,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hiring pipeline</h1>
        <p className="text-muted-foreground">
          Drag candidates between BambooHR stage labels. Spelling is kept as imported.
        </p>
      </div>
      <HiringPipelineBoard stages={stages} candidates={rows} />
    </div>
  );
}
