import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { candidates, jobOpenings, pipelineStages } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";
import { hiringAccessForEmail } from "@/lib/hiring-access";
import { HiringPipelineBoard } from "@/components/hiring-pipeline-board";

export default async function HiringBoardPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/auth/signin");
  }
  const access = await hiringAccessForEmail(session.user.email);
  if (!access.allowed) {
    redirect("/hiring");
  }

  const stages = await db
    .select({ id: pipelineStages.id, label: pipelineStages.label })
    .from(pipelineStages)
    .orderBy(asc(pipelineStages.sortOrder), asc(pipelineStages.label));

  const newStage = stages.find((stage) => stage.label === "New");
  const rows = (
    await db
      .select({
        id: candidates.id,
        firstName: candidates.firstName,
        lastName: candidates.lastName,
        pipelineStageId: candidates.pipelineStageId,
        stage: candidates.stage,
        jobTitle: jobOpenings.title,
      })
      .from(candidates)
      .leftJoin(jobOpenings, eq(candidates.jobOpeningId, jobOpenings.id))
  ).map((row) => ({
    ...row,
    pipelineStageId: row.pipelineStageId ?? newStage?.id ?? null,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Hiring pipeline</h1>
        <p className="text-muted-foreground">
          Drag candidates between BambooHR stage labels. Spelling is kept as imported.
        </p>
      </div>
      <HiringPipelineBoard stages={stages} candidates={rows} />
    </div>
  );
}
