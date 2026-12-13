import { readFileSync } from "fs";
import { join } from "path";
import {
  loadDashboardWidget,
  todoWidgetPresentation,
} from "@/lib/dashboard-widget";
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
    expect(String(logged)).toContain("track");
    expect(String(logged)).not.toMatch(/postgresql:\/\//i);
  });

  test("does not swallow successful empty results as failures", async () => {
    const log = jest.fn();
    const result = await loadDashboardWidget("pending-tasks", async () => [], [], log);
    expect(result).toEqual({ data: [], failed: false });
    expect(log).not.toHaveBeenCalled();
  });

  test("redacts connection strings from widget error logs", async () => {
    const log = jest.fn();
    await loadDashboardWidget(
      "pending-tasks",
      async () => {
        throw new Error("connect postgresql://user:secret@host/db failed");
      },
      [],
      log
    );
    expect(String(log.mock.calls[0][1])).toBe("connect postgresql://*** failed");
  });
});

describe("todoWidgetPresentation", () => {
  test("does not say all caught up when a contributing query failed", () => {
    expect(
      todoWidgetPresentation({
        hasItems: false,
        tasksFailed: false,
        approvalsFailed: true,
        timesheetsFailed: false,
        signaturesFailed: false,
      })
    ).toEqual({ failed: true, empty: false, showPartialFailure: false });
  });

  test("keeps loaded items and flags a partial failure", () => {
    expect(
      todoWidgetPresentation({
        hasItems: true,
        tasksFailed: false,
        approvalsFailed: false,
        timesheetsFailed: false,
        signaturesFailed: true,
      })
    ).toEqual({ failed: false, empty: false, showPartialFailure: true });
  });

  test("shows the empty copy only when every query succeeded with no items", () => {
    expect(
      todoWidgetPresentation({
        hasItems: false,
        tasksFailed: false,
        approvalsFailed: false,
        timesheetsFailed: false,
        signaturesFailed: false,
      })
    ).toEqual({ failed: false, empty: true, showPartialFailure: false });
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
    expect(page).toContain("todoWidgetPresentation");
    expect(page).toContain("approvalsFailed");
    expect(page).toContain("announcementsFailed");
  });
});

describe("committed drizzle SQL", () => {
  test("passes the destructive SQL guard", () => {
    expect(scanDrizzleDirectory(join(__dirname, "../../drizzle"))).toEqual([]);
  });
});
