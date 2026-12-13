import { readFileSync } from "fs";
import { join } from "path";
import {
  ALLOW_DESTRUCTIVE_ANNOTATION,
  databaseUrlForMigrate,
  findUnapprovedDestructiveSql,
  formatPendingMigrations,
  isMissingMigrationsRelation,
  listPendingMigrationTags,
  PG_CONNECT_TIMEOUT_MS,
  planDeployMigrations,
  redactSecrets,
} from "@/lib/deploy-migrations";

describe("planDeployMigrations", () => {
  test("production with a database URL migrates", () => {
    expect(
      planDeployMigrations({
        vercelEnv: "production",
        databaseUrlPresent: true,
      })
    ).toEqual({ type: "migrate" });
  });

  test("production without a database URL fails the build", () => {
    expect(() =>
      planDeployMigrations({
        vercelEnv: "production",
        databaseUrlPresent: false,
      })
    ).toThrow(/DATABASE_URL is required for production builds/);
  });

  test("preview never migrates and only checks, even when a DB URL is present", () => {
    expect(
      planDeployMigrations({
        vercelEnv: "preview",
        databaseUrlPresent: true,
      })
    ).toEqual({ type: "check" });
  });

  test("preview without a database URL still runs the static check", () => {
    expect(
      planDeployMigrations({
        vercelEnv: "preview",
        databaseUrlPresent: false,
      })
    ).toEqual({ type: "check" });
  });

  test("local and unspecified environments skip deploy-time migrate", () => {
    expect(
      planDeployMigrations({
        vercelEnv: undefined,
        databaseUrlPresent: true,
      })
    ).toEqual({ type: "skip" });
    expect(
      planDeployMigrations({
        vercelEnv: "development",
        databaseUrlPresent: true,
      })
    ).toEqual({ type: "skip" });
  });
});

describe("databaseUrlForMigrate", () => {
  test("prefers an unpooled URL when present so migrate can use transactions", () => {
    expect(
      databaseUrlForMigrate({
        DATABASE_URL: "pooled",
        DATABASE_URL_UNPOOLED: "unpooled",
      })
    ).toBe("unpooled");
    expect(
      databaseUrlForMigrate({
        DATABASE_URL: "pooled",
        POSTGRES_URL_NON_POOLING: "non-pooling",
      })
    ).toBe("non-pooling");
    expect(databaseUrlForMigrate({ DATABASE_URL: "pooled" })).toBe("pooled");
    expect(databaseUrlForMigrate({})).toBeUndefined();
  });
});

describe("listPendingMigrationTags", () => {
  const local = [
    { tag: "0040_people_ops_custom_fields", when: 100 },
    { tag: "0041_checklist_tracks", when: 200 },
    { tag: "0042_hiring_pipeline", when: 300 },
  ];

  test("returns empty when the latest applied timestamp covers the journal", () => {
    expect(listPendingMigrationTags(local, 300)).toEqual([]);
  });

  test("lists journal tags newer than the last applied migration", () => {
    expect(listPendingMigrationTags(local, 100)).toEqual([
      "0041_checklist_tracks",
      "0042_hiring_pipeline",
    ]);
  });

  test("treats a missing migrations table as everything pending", () => {
    expect(listPendingMigrationTags(local, null)).toEqual([
      "0040_people_ops_custom_fields",
      "0041_checklist_tracks",
      "0042_hiring_pipeline",
    ]);
  });
});

describe("formatPendingMigrations", () => {
  test("formats a non-zero-exit message that lists pending tags", () => {
    const message = formatPendingMigrations([
      "0041_checklist_tracks",
      "0042_hiring_pipeline",
    ]);
    expect(message).toContain("Pending migrations");
    expect(message).toContain("0041_checklist_tracks");
    expect(message).toContain("0042_hiring_pipeline");
  });

  test("returns null when nothing is pending", () => {
    expect(formatPendingMigrations([])).toBeNull();
  });
});

describe("findUnapprovedDestructiveSql", () => {
  test("flags DROP TABLE, DROP COLUMN, and TRUNCATE without an annotation", () => {
    expect(
      findUnapprovedDestructiveSql("0043_drop_tasks", "DROP TABLE employee_tasks;")
    ).toEqual(["DROP TABLE"]);
    expect(
      findUnapprovedDestructiveSql(
        "0043_drop_col",
        'ALTER TABLE "employee_tasks" DROP COLUMN "track";'
      )
    ).toEqual(["DROP COLUMN"]);
    expect(
      findUnapprovedDestructiveSql("0043_truncate", "TRUNCATE employee_tasks;")
    ).toEqual(["TRUNCATE"]);
  });

  test("allows destructive SQL when the file is annotated", () => {
    const sql = `${ALLOW_DESTRUCTIVE_ANNOTATION}\nALTER TABLE t DROP COLUMN c;`;
    expect(findUnapprovedDestructiveSql("0043_drop_col", sql)).toEqual([]);
  });

  test("does not flag DROP CONSTRAINT or CREATE INDEX", () => {
    expect(
      findUnapprovedDestructiveSql(
        "0043_constraint",
        'ALTER TABLE "enps_responses" DROP CONSTRAINT "enps_responses_response_hash_unique";'
      )
    ).toEqual([]);
    expect(
      findUnapprovedDestructiveSql(
        "0043_index",
        "CREATE INDEX IF NOT EXISTS foo ON bar (id);"
      )
    ).toEqual([]);
  });

  test("grandfathers already-applied historical DROP COLUMN migrations", () => {
    expect(
      findUnapprovedDestructiveSql(
        "0009_typical_sway",
        'ALTER TABLE "enps_responses" DROP COLUMN IF EXISTS "response_hash";'
      )
    ).toEqual([]);
    expect(
      findUnapprovedDestructiveSql(
        "0020_audit_log_employee_id",
        'ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "user_id";'
      )
    ).toEqual([]);
  });
});

describe("isMissingMigrationsRelation", () => {
  test("treats undefined table/schema as a missing migrations catalog", () => {
    expect(isMissingMigrationsRelation({ code: "42P01" })).toBe(true);
    expect(isMissingMigrationsRelation({ code: "3F000" })).toBe(true);
  });

  test("does not treat other does-not-exist errors as a missing catalog", () => {
    expect(
      isMissingMigrationsRelation({
        code: "3D000",
        message: 'database "vpeople" does not exist',
      })
    ).toBe(false);
    expect(
      isMissingMigrationsRelation(new Error('column "track" does not exist'))
    ).toBe(false);
  });

  test("uses a finite Postgres connect timeout for preview pending checks", () => {
    expect(PG_CONNECT_TIMEOUT_MS).toBe(10_000);
  });
});

describe("redactSecrets", () => {
  test("does not print connection strings", () => {
    expect(
      redactSecrets("failed postgresql://user:secret@host/db?sslmode=require")
    ).toBe("failed postgresql://***");
  });
});

describe("deploy migrator", () => {
  test("uses node-postgres with a connect timeout, not neon websocket", () => {
    const source = readFileSync(join(__dirname, "../../lib/migrate.ts"), "utf8");
    expect(source).toContain('drizzle-orm/node-postgres');
    expect(source).toContain("connectionTimeoutMillis");
    expect(source).not.toContain("neon-serverless");
    expect(source).not.toContain("@neondatabase/serverless");
  });

  test("production vercel-build migrates; preview only checks", () => {
    const source = readFileSync(
      join(__dirname, "../../scripts/vercel-build.ts"),
      "utf8"
    );
    expect(source).toContain("plan.type === \"migrate\"");
    expect(source).toContain("plan.type === \"check\"");
    expect(source).toContain("Preview build: not applying migrations");
    expect(source).not.toContain("failOnPending");
    expect(source).toContain("if (!databaseUrl)");
  });
});
