import {
  addUtcDays,
  isOlderThanHours,
  isOverdueOn,
  isWithinLastDays,
  isWithinNextDays,
} from "@/lib/date-windows";
import { isPeopleOps } from "@/lib/authz";

describe("date windows", () => {
  test("adds UTC days across month boundaries", () => {
    expect(addUtcDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addUtcDays("2026-12-30", 6)).toBe("2027-01-05");
  });

  test("probation window is last 14 days including today", () => {
    expect(isWithinLastDays("2026-12-01", "2026-12-12", 14)).toBe(true);
    expect(isWithinLastDays("2026-11-29", "2026-12-12", 14)).toBe(true);
    expect(isWithinLastDays("2026-11-28", "2026-12-12", 14)).toBe(false);
    expect(isWithinLastDays("2026-12-12", "2026-12-12", 14)).toBe(true);
    expect(isWithinLastDays("2026-12-13", "2026-12-12", 14)).toBe(false);
  });

  test("upcoming hire window is today through +6 days", () => {
    expect(isWithinNextDays("2026-12-12", "2026-12-12", 6)).toBe(true);
    expect(isWithinNextDays("2026-12-18", "2026-12-12", 6)).toBe(true);
    expect(isWithinNextDays("2026-12-19", "2026-12-12", 6)).toBe(false);
    expect(isWithinNextDays("2026-12-11", "2026-12-12", 6)).toBe(false);
  });

  test("stale new applicants are older than 48 hours", () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    expect(isOlderThanHours(new Date("2026-12-10T12:00:00.000Z"), now, 48)).toBe(true);
    expect(isOlderThanHours(new Date("2026-12-10T12:00:01.000Z"), now, 48)).toBe(false);
  });

  test("overdue is strictly before today", () => {
    expect(isOverdueOn("2026-12-11", "2026-12-12")).toBe(true);
    expect(isOverdueOn("2026-12-12", "2026-12-12")).toBe(false);
    expect(isOverdueOn(null, "2026-12-12")).toBe(false);
  });
});

describe("People Ops gate", () => {
  test("only HR and full admin are People Ops", () => {
    expect(isPeopleOps({ accessLevel: "full_admin" })).toBe(true);
    expect(isPeopleOps({ accessLevel: "employee", canManageUsers: true })).toBe(true);
    expect(isPeopleOps({ accessLevel: "manager" })).toBe(false);
    expect(isPeopleOps({ accessLevel: "global_view" })).toBe(false);
    expect(isPeopleOps({ accessLevel: "regional_view" })).toBe(false);
  });
});
