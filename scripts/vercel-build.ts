import { spawnSync } from "child_process";
import {
  databaseUrlForMigrate,
  formatPendingMigrations,
  listPendingMigrationsForDatabase,
  planDeployMigrations,
  redactSecrets,
  runStaticMigrationChecks,
} from "../lib/deploy-migrations";
import { runMigrations } from "../lib/migrate";

function runNextBuild(): never {
  const result = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: process.env,
  });
  process.exit(result.status ?? 1);
}

async function main() {
  const staticCheck = runStaticMigrationChecks();
  if (!staticCheck.ok) {
    console.error(staticCheck.message);
    process.exit(1);
  }

  const databaseUrl = databaseUrlForMigrate(process.env);
  const plan = planDeployMigrations({
    vercelEnv: process.env.VERCEL_ENV,
    databaseUrlPresent: Boolean(databaseUrl),
  });

  if (plan.type === "migrate") {
    console.log(
      "Applying pending Drizzle migrations (VERCEL_ENV=production)..."
    );
    try {
      await runMigrations(databaseUrl as string);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("❌ Migration failed:", redactSecrets(message));
      process.exit(1);
    }
  } else if (plan.type === "check") {
    console.log(
      "Preview build: not applying migrations (preview shares the production database)."
    );
    if (databaseUrl) {
      try {
        const pending = await listPendingMigrationsForDatabase(databaseUrl);
        const message = formatPendingMigrations(pending);
        if (message) {
          if (plan.failOnPending) {
            console.error(message);
            process.exit(1);
          }
          console.warn(message);
          console.warn(
            "Preview will continue. Production deploys apply these migrations before going live."
          );
        } else {
          console.log("Database is up to date with local migrations.");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(
          "Could not list pending migrations:",
          redactSecrets(message)
        );
      }
    }
  }

  runNextBuild();
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(redactSecrets(message));
  process.exit(1);
});
