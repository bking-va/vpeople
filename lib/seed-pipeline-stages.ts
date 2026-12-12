import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pipelineStages } from "@/lib/db/schema";
import {
  BAMBOO_PIPELINE_STAGE_LABELS,
  mapsToStageForLabel,
} from "@/lib/pipeline-stages";

export async function seedPipelineStages(
  executor: Pick<typeof db, "select" | "insert"> = db
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;
  let order = 0;
  for (const label of BAMBOO_PIPELINE_STAGE_LABELS) {
    const existing = await executor
      .select({ id: pipelineStages.id })
      .from(pipelineStages)
      .where(eq(pipelineStages.label, label))
      .limit(1);
    if (existing.length > 0) {
      skipped += 1;
      order += 10;
      continue;
    }
    await executor.insert(pipelineStages).values({
      label,
      sortOrder: order,
      mapsToStage: mapsToStageForLabel(label),
    });
    inserted += 1;
    order += 10;
  }
  return { inserted, skipped };
}

/** Pull exact labels from imported ATS rows. Does not rewrite spelling. */
export async function syncPipelineStagesFromImportedLabels(
  labels: string[],
  executor: Pick<typeof db, "select" | "insert"> = db
): Promise<number> {
  let inserted = 0;
  const [maxRow] = await executor
    .select({ max: sql<number>`coalesce(max(${pipelineStages.sortOrder}), 0)` })
    .from(pipelineStages);
  let order = Number(maxRow?.max ?? 0) + 10;
  const seen = new Set<string>();
  for (const raw of labels) {
    const label = raw.trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const existing = await executor
      .select({ id: pipelineStages.id })
      .from(pipelineStages)
      .where(eq(pipelineStages.label, label))
      .limit(1);
    if (existing.length > 0) continue;
    await executor.insert(pipelineStages).values({
      label,
      sortOrder: order,
      mapsToStage: mapsToStageForLabel(label),
    });
    inserted += 1;
    order += 10;
  }
  return inserted;
}
