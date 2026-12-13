import {
  isWaitingPeriodComplete,
  waitingPeriodEndDate,
  upcomingAccrualPeriodKeys,
  applyCarryover,
  projectBalance,
  pendingDaysOverlapping,
  timeOffWaitingPeriodError,
} from "@/lib/time-off-policy-math";
import {
  employeeIdsNeedingBalances,
  employeeMatchesPolicyAssignment,
  scopeWhosOutRows,
} from "@/lib/time-off-assignment";
import { canManageTimeOffOperations } from "@/lib/authz";

describe("waiting period", () => {
  test("null or zero waiting period is immediately eligible", () => {
    expect(
      isWaitingPeriodComplete({
        hireDate: "2026-01-01",
        waitingPeriodDays: null,
        asOf: new Date("2026-01-01T00:00:00Z"),
      })
    ).toBe(true);
    expect(
      isWaitingPeriodComplete({
        hireDate: "2026-01-01",
        waitingPeriodDays: 0,
        asOf: new Date("2026-01-01T00:00:00Z"),
      })
    ).toBe(true);
  });

  test("fails closed when a waiting period is set but hire date is missing", () => {
    expect(
      isWaitingPeriodComplete({
        hireDate: null,
        waitingPeriodDays: 90,
        asOf: new Date("2026-06-01T00:00:00Z"),
      })
    ).toBe(false);
  });

  test("eligibility starts on hire date plus waiting days", () => {
    expect(waitingPeriodEndDate("2026-01-01", 90)).toBe("2026-04-01");
    expect(
      isWaitingPeriodComplete({
        hireDate: "2026-01-01",
        waitingPeriodDays: 90,
        asOf: new Date("2026-03-31T12:00:00Z"),
      })
    ).toBe(false);
    expect(
      isWaitingPeriodComplete({
        hireDate: "2026-01-01",
        waitingPeriodDays: 90,
        asOf: new Date("2026-04-01T00:00:00Z"),
      })
    ).toBe(true);
  });
});

describe("accrual periods for projection", () => {
  test("monthly projection skips the current already-accrued month", () => {
    expect(
      upcomingAccrualPeriodKeys(
        "monthly",
        new Date("2026-03-15T12:00:00Z"),
        new Date("2026-06-10T12:00:00Z")
      )
    ).toEqual(["2026-04", "2026-05", "2026-06"]);
  });

  test("annual projection only includes later calendar years", () => {
    expect(
      upcomingAccrualPeriodKeys(
        "annual",
        new Date("2026-03-15T12:00:00Z"),
        new Date("2028-01-02T12:00:00Z")
      )
    ).toEqual(["2027", "2028"]);
  });

  test("biweekly projection includes a fortnight that starts on the until date", () => {
    expect(
      upcomingAccrualPeriodKeys(
        "biweekly",
        new Date("2026-01-06T00:00:00Z"),
        new Date("2026-01-12T00:00:00Z")
      )
    ).toEqual(["2026-F02"]);
  });

  test("empty or none period yields no accrual keys", () => {
    expect(
      upcomingAccrualPeriodKeys(
        "none",
        new Date("2026-01-01T00:00:00Z"),
        new Date("2026-12-31T00:00:00Z")
      )
    ).toEqual([]);
    expect(
      upcomingAccrualPeriodKeys(
        null,
        new Date("2026-01-01T00:00:00Z"),
        new Date("2026-12-31T00:00:00Z")
      )
    ).toEqual([]);
  });
});

describe("carryover", () => {
  test("unlimited carryover (null cap) forfeits nothing", () => {
    expect(applyCarryover(18.5, null)).toEqual({ next: 18.5, forfeited: 0 });
  });

  test("forfeits unused days above the cap", () => {
    expect(applyCarryover(12, 5)).toEqual({ next: 5, forfeited: 7 });
    expect(applyCarryover(3, 5)).toEqual({ next: 3, forfeited: 0 });
  });
});

describe("projectBalance", () => {
  test("does not invent accrual when rate is empty", () => {
    const result = projectBalance({
      currentBalance: 4,
      asOf: new Date("2026-03-01T00:00:00Z"),
      until: new Date("2026-12-01T00:00:00Z"),
      accrualRate: null,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    expect(result.accrued).toBe(0);
    expect(result.projected).toBe(4);
  });

  test("accrues monthly rate for each upcoming period and caps at maxBalance", () => {
    const result = projectBalance({
      currentBalance: 10,
      asOf: new Date("2026-01-15T00:00:00Z"),
      until: new Date("2026-04-15T00:00:00Z"),
      accrualRate: 1.25,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: 12,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    // Feb, Mar, Apr = 3.75, capped at 12
    expect(result.accrued).toBe(2);
    expect(result.projected).toBe(12);
    expect(result.periods).toBe(3);
  });

  test("skips accrual until the waiting period ends", () => {
    const result = projectBalance({
      currentBalance: 0,
      asOf: new Date("2026-01-15T00:00:00Z"),
      until: new Date("2026-05-15T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: 90,
      hireDate: "2026-01-01",
    });
    // Eligible 2026-04-01; periods Apr, May
    expect(result.eligible).toBe(true);
    expect(result.accrued).toBe(2);
    expect(result.projected).toBe(2);
  });

  test("applies carryover when the window crosses January 1", () => {
    const result = projectBalance({
      currentBalance: 12,
      asOf: new Date("2026-12-15T00:00:00Z"),
      until: new Date("2027-02-15T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: 5,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    // Jan 1: forfeit 7 (12 -> 5), then Jan + Feb accrue 2
    expect(result.forfeited).toBe(7);
    expect(result.accrued).toBe(2);
    expect(result.projected).toBe(7);
  });

  test("does not re-apply January carryover when asOf is already in January", () => {
    const result = projectBalance({
      currentBalance: 12,
      asOf: new Date("2027-01-15T00:00:00Z"),
      until: new Date("2027-02-15T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: 5,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    expect(result.forfeited).toBe(0);
    expect(result.accrued).toBe(1);
    expect(result.projected).toBe(13);
  });

  test("credits a period when waiting period ends inside it", () => {
    const result = projectBalance({
      currentBalance: 0,
      asOf: new Date("2026-03-15T00:00:00Z"),
      until: new Date("2026-04-15T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: 90,
      hireDate: "2026-01-15",
    });
    expect(result.eligible).toBe(true);
    expect(result.accrued).toBe(1);
    expect(result.projected).toBe(1);
  });

  test("dated pending usage is applied after intervening accrual caps", () => {
    const result = projectBalance({
      currentBalance: 11,
      asOf: new Date("2026-01-15T00:00:00Z"),
      until: new Date("2026-02-20T00:00:00Z"),
      accrualRate: 2,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: 12,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
      usageEvents: [{ at: new Date("2026-02-10T00:00:00Z"), days: 3 }],
    });
    // Feb 1: 11+2 capped at 12, then Feb 10 usage 3 → 9
    expect(result.accrued).toBe(1);
    expect(result.projected).toBe(9);
  });

  test("applies pending usage before January carryover", () => {
    const result = projectBalance({
      currentBalance: 12,
      asOf: new Date("2026-12-15T00:00:00Z"),
      until: new Date("2027-01-02T00:00:00Z"),
      accrualRate: null,
      accrualPeriod: "none",
      maxCarryover: 5,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
      usageEvents: [{ at: new Date("2026-12-20T00:00:00Z"), days: 8 }],
    });
    expect(result.forfeited).toBe(0);
    expect(result.projected).toBe(4);
  });

  test("credits the current period once the waiting period ends inside it", () => {
    const result = projectBalance({
      currentBalance: 0,
      asOf: new Date("2026-04-10T00:00:00Z"),
      until: new Date("2026-04-20T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: 90,
      hireDate: "2026-01-15",
    });
    expect(result.eligible).toBe(true);
    expect(result.accrued).toBe(1);
    expect(result.projected).toBe(1);
  });

  test("does not claw back a live balance that is already above maxBalance", () => {
    const result = projectBalance({
      currentBalance: 15,
      asOf: new Date("2026-01-15T00:00:00Z"),
      until: new Date("2026-03-15T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: 12,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    expect(result.accrued).toBe(0);
    expect(result.projected).toBe(15);
  });

  test("returns the current balance when until is an invalid date", () => {
    const result = projectBalance({
      currentBalance: 4,
      asOf: new Date("2026-03-01T00:00:00Z"),
      until: new Date("invalid"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
    });
    expect(result.projected).toBe(4);
    expect(result.accrued).toBe(0);
  });

  test("subtracts scheduled usage from the projected balance", () => {
    const result = projectBalance({
      currentBalance: 10,
      asOf: new Date("2026-03-01T00:00:00Z"),
      until: new Date("2026-03-01T00:00:00Z"),
      accrualRate: 1,
      accrualPeriod: "monthly",
      maxCarryover: null,
      maxBalance: null,
      waitingPeriodDays: null,
      hireDate: "2020-01-01",
      scheduledUsage: 3,
    });
    expect(result.projected).toBe(7);
  });
});

describe("policy assignment by location and group", () => {
  test("matches the assigned location", () => {
    expect(
      employeeMatchesPolicyAssignment(
        { locationId: 3, employeeGroupId: null },
        { locationId: 3, employeeGroupId: null }
      )
    ).toBe(true);
    expect(
      employeeMatchesPolicyAssignment(
        { locationId: 4, employeeGroupId: null },
        { locationId: 3, employeeGroupId: null }
      )
    ).toBe(false);
  });

  test("when a group is set, only that group at the location matches", () => {
    expect(
      employeeMatchesPolicyAssignment(
        { locationId: 3, employeeGroupId: 9 },
        { locationId: 3, employeeGroupId: 9 }
      )
    ).toBe(true);
    expect(
      employeeMatchesPolicyAssignment(
        { locationId: 3, employeeGroupId: 8 },
        { locationId: 3, employeeGroupId: 9 }
      )
    ).toBe(false);
    expect(
      employeeMatchesPolicyAssignment(
        { locationId: 3, employeeGroupId: null },
        { locationId: 3, employeeGroupId: 9 }
      )
    ).toBe(false);
  });
});

describe("pending usage and assignment reuse", () => {
  test("counts only pending requests overlapping the window", () => {
    const requests = [
      {
        startDate: "2026-04-01",
        endDate: "2026-04-03",
        daysRequested: "3",
        status: "pending",
      },
      {
        startDate: "2026-04-10",
        endDate: "2026-04-11",
        daysRequested: "2",
        status: "approved",
      },
      {
        startDate: "2026-06-01",
        endDate: "2026-06-02",
        daysRequested: "2",
        status: "pending",
      },
    ];
    expect(
      pendingDaysOverlapping(
        requests,
        new Date("2026-04-01T00:00:00Z"),
        new Date("2026-04-30T00:00:00Z")
      )
    ).toBe(3);
  });

  test("does not recreate balances that already exist (imported or assigned)", () => {
    expect(employeeIdsNeedingBalances([1, 2, 3], [2])).toEqual([1, 3]);
  });

  test("regional_view team calendar only includes scoped employees", () => {
    const rows = [
      { employeeId: 1, name: "Ada" },
      { employeeId: 2, name: "Lin" },
      { employeeId: 3, name: "Out" },
    ];
    expect(scopeWhosOutRows(rows, new Set([1, 2])).map((row) => row.employeeId)).toEqual([
      1, 2,
    ]);
    expect(scopeWhosOutRows(rows, "all")).toHaveLength(3);
  });
});

describe("waiting period on every request entrypoint", () => {
  test("blocks requests that start before eligibility", () => {
    expect(
      timeOffWaitingPeriodError({
        hireDate: "2026-01-01",
        waitingPeriodDays: 90,
        startDate: "2026-03-01",
      })
    ).toBe("This policy is still in its waiting period");
    expect(
      timeOffWaitingPeriodError({
        hireDate: "2026-01-01",
        waitingPeriodDays: 90,
        startDate: "2026-04-01",
      })
    ).toBeNull();
  });
});

describe("People Ops policy permissions", () => {
  test("People Ops (HR or full_admin) can manage regional policies; regional_view cannot", () => {
    expect(
      canManageTimeOffOperations({
        accessLevel: "full_admin",
        canManageUsers: false,
      })
    ).toBe(true);
    expect(
      canManageTimeOffOperations({
        accessLevel: "employee",
        canManageUsers: true,
      })
    ).toBe(true);
    expect(
      canManageTimeOffOperations({
        accessLevel: "regional_view",
        canManageUsers: false,
      })
    ).toBe(false);
    expect(
      canManageTimeOffOperations({
        accessLevel: "manager",
        canManageUsers: false,
      })
    ).toBe(false);
  });
});
