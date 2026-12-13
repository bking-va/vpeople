import { readFileSync } from "fs";
import { join } from "path";
import { loadDashboardWidget } from "@/lib/dashboard-widget";
import { scanDrizzleDirectory } from "@/lib/deploy-migrations";

describe("loadDashboardWidget", () => {
  test("returns the query result when it succeeds", async () => {
    const result = await loadDashboardWidget("pending-tasks", async () => [1, 2], []);
    expect(result).toEqual({ data: [1, 2], failed: false });
  });

  test("logs and returns the fallback when the query throws", async () => {
    const log = jest.fn();
    const error = new Error('column "track" does not exist');
    const result = await loadDashboardWidget(
      "pending-tasks",
      async () => {
        throw error;
      },
      [],
      log
    );

    expect(result).toEqual({ data: [], failed: true });
    expect(log).toHaveBeenCalledTimes(1);
    const [message, logged] = log.mock.calls[0];
    expect(message).toContain("pending-tasks");
    expect(logged).toBe(error);
  });

  test("does not swallow successful empty results as failures", async () => {
    const log = jest.fn();
    const result = await loadDashboardWidget("pending-tasks", async () => [], [], log);
    expect(result).toEqual({ data: [], failed: false });
    expect(log).not.toHaveBeenCalled();
  });
});

describe("home page widget wiring", () => {
  test("wraps pending tasks and other optional dashboard queries", () => {
    const page = readFileSync(
      join(__dirname, "../../app/(dashboard)/page.tsx"),
      "utf8"
    );
    expect(page).toContain('"pending-tasks"');
    expect(page).toContain('"onboarding-tasks"');
    expect(page).toContain("loadDashboardWidget");
    expect(page).toContain("DashboardWidgetState");
  });
});

describe("committed drizzle SQL", () => {
  test("passes the destructive SQL guard", () => {
    expect(scanDrizzleDirectory(join(__dirname, "../../drizzle"))).toEqual([]);
  });
});
