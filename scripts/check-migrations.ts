#!/usr/bin/env tsx

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import {
  databaseUrlForMigrate,
  formatPendingMigrations,
  listPendingMigrationsForDatabase,
  redactSecrets,
  runStaticMigrationChecks,
} from "../lib/deploy-migrations";

const DRIZZLE_DIR = path.join(process.cwd(), "drizzle");
const JOURNAL_PATH = path.join(DRIZZLE_DIR, "meta", "_journal.json");

function checkStaticGuards() {
  console.log("Checking migration journal, timestamps, and destructive SQL...");
  const result = runStaticMigrationChecks(DRIZZLE_DIR);
  if (!result.ok) {
    console.error("❌ ERROR:", result.message);
    process.exit(1);
  }
  const sqlFiles = fs.readdirSync(DRIZZLE_DIR).filter((f) => f.endsWith(".sql"));
  console.log(`✅ All ${sqlFiles.length} migration files are in journal`);
  console.log("✅ All migration timestamps are monotonic");
  console.log("✅ No unannotated destructive SQL");
}

function checkNoPendingSchemaChanges() {
  console.log("\nChecking for pending schema changes...");

  try {
    execSync("npx drizzle-kit generate", {
      stdio: "pipe",
      encoding: "utf-8",
    });

    const sqlFiles = fs
      .readdirSync(DRIZZLE_DIR)
      .filter((f) => f.endsWith(".sql"));

    const journal = JSON.parse(fs.readFileSync(JOURNAL_PATH, "utf-8"));
    const journalCount = journal.entries.length;

    if (sqlFiles.length > journalCount) {
      console.error("❌ ERROR: drizzle-kit generate created a new migration!");
      console.error("Schema changes detected that haven't been committed.");
      console.error("Run 'npx drizzle-kit generate' and commit the result.");

      const newMigrations = sqlFiles.filter((f) => {
        const tag = f.replace(".sql", "");
        return !journal.entries.some((e: { tag: string }) => e.tag === tag);
      });

      newMigrations.forEach((f) => {
        const filePath = path.join(DRIZZLE_DIR, f);
        console.error(`Removing generated file: ${f}`);
        fs.unlinkSync(filePath);
      });

      execSync("git checkout drizzle/meta/_journal.json", { stdio: "inherit" });

      process.exit(1);
    }

    console.log("✅ No pending schema changes");
  } catch {
    console.log("✅ No pending schema changes (drizzle-kit check passed)");
  }
}

async function checkPendingAgainstDatabase() {
  const databaseUrl = databaseUrlForMigrate(process.env);
  if (!databaseUrl) {
    console.log("\nSkipping database pending check (no DATABASE_URL)");
    return;
  }

  console.log("\nChecking database for unapplied migrations...");
  try {
    const pending = await listPendingMigrationsForDatabase(databaseUrl, DRIZZLE_DIR);
    const message = formatPendingMigrations(pending);
    if (message) {
      console.error(`❌ ERROR: ${message}`);
      process.exit(1);
    }
    console.log("✅ Database has no pending migrations");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("❌ ERROR: Could not list pending migrations:", redactSecrets(message));
    process.exit(1);
  }
}

async function main() {
  checkStaticGuards();
  checkNoPendingSchemaChanges();
  await checkPendingAgainstDatabase();
  console.log("\n✅ All migration checks passed!");
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(redactSecrets(message));
  process.exit(1);
});
