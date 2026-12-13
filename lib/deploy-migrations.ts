import * as fs from "fs";
import * as path from "path";

export const ALLOW_DESTRUCTIVE_ANNOTATION = "-- allow-destructive";

/** Already-applied SQL files that contain DROP COLUMN. Do not edit those files. */
export const GRANDFATHERED_DESTRUCTIVE_TAGS = new Set([
  "0009_typical_sway",
  "0020_audit_log_employee_id",
]);

const DESTRUCTIVE_PATTERNS: { kind: string; pattern: RegExp }[] = [
  { kind: "DROP TABLE", pattern: /\bDROP\s+TABLE\b/i },
  { kind: "DROP COLUMN", pattern: /\bDROP\s+COLUMN\b/i },
  { kind: "TRUNCATE", pattern: /\bTRUNCATE\b/i },
  { kind: "DROP SCHEMA", pattern: /\bDROP\s+SCHEMA\b/i },
  { kind: "DROP DATABASE", pattern: /\bDROP\s+DATABASE\b/i },
];

export const PG_CONNECT_TIMEOUT_MS = 10_000;

export type DeployMigrationPlan =
  | { type: "migrate" }
  | { type: "check" }
  | { type: "skip" };

export type LocalMigration = { tag: string; when: number };

export function planDeployMigrations(input: {
  vercelEnv?: string;
  databaseUrlPresent: boolean;
}): DeployMigrationPlan {
  if (input.vercelEnv === "production") {
    if (!input.databaseUrlPresent) {
      throw new Error("DATABASE_URL is required for production builds");
    }
    return { type: "migrate" };
  }
  if (input.vercelEnv === "preview") {
    // Previews share the production Neon DB. Never migrate it; warn on pending.
    return { type: "check" };
  }
  return { type: "skip" };
}

export function databaseUrlForMigrate(
  env: Record<string, string | undefined>
): string | undefined {
  const unpooled =
    env.DATABASE_URL_UNPOOLED?.trim() || env.POSTGRES_URL_NON_POOLING?.trim();
  if (unpooled) return unpooled;
  const url = env.DATABASE_URL?.trim();
  return url || undefined;
}

export function listPendingMigrationTags(
  local: LocalMigration[],
  lastAppliedCreatedAt: number | null
): string[] {
  if (lastAppliedCreatedAt === null) {
    return local.map((entry) => entry.tag);
  }
  return local
    .filter((entry) => entry.when > lastAppliedCreatedAt)
    .map((entry) => entry.tag);
}

export function formatPendingMigrations(pending: string[]): string | null {
  if (pending.length === 0) return null;
  const lines = pending.map((tag) => `  - ${tag}`).join("\n");
  return `Pending migrations (not applied to the database):\n${lines}`;
}

export function findUnapprovedDestructiveSql(tag: string, sql: string): string[] {
  if (GRANDFATHERED_DESTRUCTIVE_TAGS.has(tag)) return [];
  if (hasDestructiveAnnotation(sql)) return [];
  return DESTRUCTIVE_PATTERNS.filter(({ pattern }) => pattern.test(sql)).map(
    ({ kind }) => kind
  );
}

function hasDestructiveAnnotation(sql: string): boolean {
  return /(?:^|\n)\s*--\s*allow-destructive\b/i.test(sql);
}

export function redactSecrets(text: string): string {
  return text
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "postgresql://***")
    .replace(/DATABASE_URL[^\s]*/gi, "DATABASE_URL=***");
}

export function isMissingMigrationsRelation(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = (error as { code?: unknown }).code;
  return code === "42P01" || code === "3F000";
}

export function loadLocalMigrationsFromDisk(
  drizzleDir = path.join(process.cwd(), "drizzle")
): LocalMigration[] {
  const journalPath = path.join(drizzleDir, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf-8")) as {
    entries: { tag: string; when: number }[];
  };
  return journal.entries.map((entry) => ({ tag: entry.tag, when: entry.when }));
}

export type StaticMigrationCheckResult =
  | { ok: true }
  | { ok: false; message: string };

export function runStaticMigrationChecks(
  drizzleDir = path.join(process.cwd(), "drizzle")
): StaticMigrationCheckResult {
  const sqlFiles = fs
    .readdirSync(drizzleDir)
    .filter((file) => file.endsWith(".sql"))
    .map((file) => file.replace(/\.sql$/, ""));

  const journalPath = path.join(drizzleDir, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf-8")) as {
    entries: { tag: string; when: number }[];
  };
  const journalTags = new Set(journal.entries.map((entry) => entry.tag));

  const missing = sqlFiles.filter((tag) => !journalTags.has(tag));
  if (missing.length > 0) {
    return {
      ok: false,
      message:
        "The following migration files are not in _journal.json:\n" +
        missing.map((tag) => `  - ${tag}.sql`).join("\n"),
    };
  }

  let prevWhen = 0;
  const timestampErrors: string[] = [];
  for (const entry of journal.entries) {
    if (entry.when <= prevWhen) {
      timestampErrors.push(
        `Migration ${entry.tag} has timestamp ${entry.when} which is not greater than previous ${prevWhen}`
      );
    }
    prevWhen = entry.when;
  }
  if (timestampErrors.length > 0) {
    return {
      ok: false,
      message:
        "Non-monotonic migration timestamps detected:\n" +
        timestampErrors.map((line) => `  - ${line}`).join("\n"),
    };
  }

  const destructive = scanDrizzleDirectory(drizzleDir);
  if (destructive.length > 0) {
    const details = destructive
      .map((row) => `  - ${row.tag}.sql: ${row.kinds.join(", ")}`)
      .join("\n");
    return {
      ok: false,
      message:
        `Destructive SQL requires a "${ALLOW_DESTRUCTIVE_ANNOTATION}" annotation:\n` +
        details,
    };
  }

  return { ok: true };
}

export function scanDrizzleDirectory(
  drizzleDir = path.join(process.cwd(), "drizzle")
): { tag: string; kinds: string[] }[] {
  const sqlFiles = fs
    .readdirSync(drizzleDir)
    .filter((file) => file.endsWith(".sql"));
  const violations: { tag: string; kinds: string[] }[] = [];
  for (const file of sqlFiles) {
    const tag = file.replace(/\.sql$/, "");
    const sql = fs.readFileSync(path.join(drizzleDir, file), "utf-8");
    const kinds = findUnapprovedDestructiveSql(tag, sql);
    if (kinds.length > 0) {
      violations.push({ tag, kinds });
    }
  }
  return violations;
}

export async function readLastAppliedMigrationCreatedAt(
  databaseUrl: string
): Promise<number | null> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: PG_CONNECT_TIMEOUT_MS,
  });
  try {
    const result = await pool.query<{ created_at: string | number | bigint | null }>(
      `select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1`
    );
    if (result.rows.length === 0) return 0;
    return Number(result.rows[0].created_at);
  } catch (error) {
    if (isMissingMigrationsRelation(error)) return null;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(redactSecrets(message));
  } finally {
    await pool.end();
  }
}

export async function listPendingMigrationsForDatabase(
  databaseUrl: string,
  drizzleDir = path.join(process.cwd(), "drizzle")
): Promise<string[]> {
  const local = loadLocalMigrationsFromDisk(drizzleDir);
  const lastApplied = await readLastAppliedMigrationCreatedAt(databaseUrl);
  return listPendingMigrationTags(local, lastApplied);
}
