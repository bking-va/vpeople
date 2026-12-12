import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, inArray, like } from "drizzle-orm";
import { customFields, customFieldValues } from "@/lib/db/schema";
import { PEOPLE_OPS_CUSTOM_FIELDS } from "@/lib/people-ops-custom-fields";
import { seedPeopleOpsCustomFields } from "@/lib/seed-people-ops-custom-fields";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

describe("People Ops custom field seed (Postgres)", () => {
  afterAll(async () => {
    await pool.end();
  });

  test("is idempotent and does not invent employee values", async () => {
    const first = await seedPeopleOpsCustomFields(db);
    const second = await seedPeopleOpsCustomFields(db);
    expect(second.inserted).toBe(0);
    expect(first.inserted + first.skipped).toBe(PEOPLE_OPS_CUSTOM_FIELDS.length);
    expect(second.skipped).toBe(PEOPLE_OPS_CUSTOM_FIELDS.length);

    const rows = await db
      .select({
        id: customFields.id,
        name: customFields.name,
        bambooId: customFields.bambooId,
      })
      .from(customFields)
      .where(
        inArray(
          customFields.bambooId,
          PEOPLE_OPS_CUSTOM_FIELDS.map((field) => field.bambooId)
        )
      );
    expect(rows.length).toBe(PEOPLE_OPS_CUSTOM_FIELDS.length);

    const ids = rows.map((row) => row.id);
    const values = await db
      .select({ id: customFieldValues.id })
      .from(customFieldValues)
      .where(inArray(customFieldValues.customFieldId, ids));
    expect(values).toEqual([]);
  });

  test("does not store a workflow trigger flag on the definitions", async () => {
    const rows = await db
      .select({ bambooId: customFields.bambooId, name: customFields.name })
      .from(customFields)
      .where(like(customFields.bambooId, "vpeople:part-b:%"));
    expect(JSON.stringify(rows)).not.toMatch(/workflow/i);
  });
});
