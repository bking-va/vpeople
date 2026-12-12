import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { customFields } from "@/lib/db/schema";
import { PEOPLE_OPS_CUSTOM_FIELDS } from "@/lib/people-ops-custom-fields";

/** Idempotent field definitions. Never writes custom_field_values. */
export async function seedPeopleOpsCustomFields(
  executor: Pick<typeof db, "select" | "insert"> = db
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;
  for (const field of PEOPLE_OPS_CUSTOM_FIELDS) {
    const existing = await executor
      .select({ id: customFields.id })
      .from(customFields)
      .where(
        or(
          eq(customFields.bambooId, field.bambooId),
          and(
            sql`lower(${customFields.name}) = ${field.name.toLowerCase()}`,
            eq(customFields.entityType, field.entityType)
          )
        )
      )
      .limit(1);
    if (existing.length > 0) {
      skipped += 1;
      continue;
    }
    await executor.insert(customFields).values(field);
    inserted += 1;
  }
  return { inserted, skipped };
}
