import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool as PgPool } from "pg";
import path from "path";
import { PG_CONNECT_TIMEOUT_MS, redactSecrets } from "./deploy-migrations";

export async function runMigrations(databaseUrl: string) {
  console.log("Running database migrations...");

  const migrationsFolder = path.join(process.cwd(), "drizzle");
  console.log("Migrations folder:", migrationsFolder);

  const pool = new PgPool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: PG_CONNECT_TIMEOUT_MS,
  });
  try {
    await migratePg(drizzlePg(pool), { migrationsFolder });
    console.log("✅ Migrations completed successfully");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(redactSecrets(message));
  } finally {
    await pool.end();
  }
}
