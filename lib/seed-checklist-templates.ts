import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskTemplates } from "@/lib/db/schema";
import { PEOPLE_OPS_CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";

/** Idempotent template definitions. Never inserts employee_tasks. */
export async function seedChecklistTemplates(
  executor: Pick<typeof db, "select" | "insert"> = db
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;
  for (const template of PEOPLE_OPS_CHECKLIST_TEMPLATES) {
    const existing = await executor
      .select({ id: taskTemplates.id })
      .from(taskTemplates)
      .where(
        and(
          sql`lower(${taskTemplates.name}) = ${template.name.toLowerCase()}`,
          eq(taskTemplates.taskType, template.taskType)
        )
      )
      .limit(1);
    if (existing.length > 0) {
      skipped += 1;
      continue;
    }
    await executor.insert(taskTemplates).values(template);
    inserted += 1;
  }
  return { inserted, skipped };
}
