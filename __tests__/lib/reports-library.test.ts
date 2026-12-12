import {
  lastTwelveMonths,
  peopleByMonthCounts,
  peopleByMonthToCsv,
  timeOffLiabilityToCsv,
} from "@/lib/reports/library-format";

describe("reports library", () => {
  test("People By Month counts headcount, hires, and terminations without names", () => {
    const months = ["2026-01", "2026-02"];
    const rows = peopleByMonthCounts(
      [
        { hireDate: "2025-12-01", terminationDate: null },
        { hireDate: "2026-01-15", terminationDate: null },
        { hireDate: "2024-01-01", terminationDate: "2026-02-10" },
      ],
      months
    );
    expect(rows[0]).toEqual({
      month: "2026-01",
      headcount: 3,
      hires: 1,
      terminations: 0,
    });
    expect(rows[1]).toEqual({
      month: "2026-02",
      headcount: 2,
      hires: 0,
      terminations: 1,
    });
    const csv = peopleByMonthToCsv(rows);
    expect(csv).toContain("Month");
    expect(csv).not.toMatch(/@|sin|ssn|salary/i);
  });

  test("time-off liability CSV omits money when pay is hidden", () => {
    const withPay = timeOffLiabilityToCsv(
      [{ policy: "Vacation", days: 10, dailyRate: 100, liability: 1000 }],
      true
    );
    const withoutPay = timeOffLiabilityToCsv(
      [{ policy: "Vacation", days: 10, dailyRate: 100, liability: 1000 }],
      false
    );
    expect(withPay).toContain("Liability");
    expect(withoutPay).not.toContain("Liability");
    expect(lastTwelveMonths(new Date("2026-12-01T00:00:00Z")).slice(-1)[0]).toBe("2026-12");
  });
});
