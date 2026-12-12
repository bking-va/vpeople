import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employeeTasks, taskTemplates } from "@/lib/db/schema";
import { PEOPLE_OPS_CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";

type SeedExecutor = Pick<typeof db, "select" | "insert" | "update">;

/** Idempotent template definitions. Never inserts employee_tasks. */
export async function seedChecklistTemplates(
  executor: SeedExecutor = db
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;
  for (const template of PEOPLE_OPS_CHECKLIST_TEMPLATES) {
    const existing = await executor
      .select({ id: taskTemplates.id })
      .from(taskTemplates)
      .where(
        and(
          eq(taskTemplates.taskType, template.taskType),
          eq(taskTemplates.orderIndex, template.orderIndex)
        )
      )
      .limit(1);
    if (existing.length > 0) {
      await executor
        .update(taskTemplates)
        .set({
          name: template.name,
          description: template.description,
          assignedToRole: template.assignedToRole,
          dueDaysFromStart: template.dueDaysFromStart,
          track: template.track,
          region: template.region,
          offboardingKind: template.offboardingKind,
          updatedAt: new Date(),
        })
        .where(eq(taskTemplates.id, existing[0].id));
      await executor
        .update(employeeTasks)
        .set({
          title: template.name,
          description: template.description,
        })
        .where(eq(employeeTasks.templateId, existing[0].id));
      skipped += 1;
      continue;
    }
    await executor.insert(taskTemplates).values(template);
    inserted += 1;
  }
  return { inserted, skipped };
}
