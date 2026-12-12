import { csvRow } from "@/lib/csv";

export function monthEnd(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  const end = new Date(Date.UTC(year, month, 0));
  return end.toISOString().slice(0, 10);
}

export function monthStart(yearMonth: string): string {
  return `${yearMonth}-01`;
}

export function lastTwelveMonths(asOf: Date = new Date()): string[] {
  const months: string[] = [];
  const y = asOf.getUTCFullYear();
  const m = asOf.getUTCMonth() + 1;
  for (let i = 11; i >= 0; i--) {
    const date = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
    );
  }
  return months;
}

export function peopleByMonthCounts(
  people: { hireDate: string | null; terminationDate: string | null }[],
  months: string[]
): Array<{ month: string; headcount: number; hires: number; terminations: number }> {
  return months.map((month) => {
    const start = monthStart(month);
    const end = monthEnd(month);
    let headcount = 0;
    let hires = 0;
    let terminations = 0;
    for (const person of people) {
      if (person.hireDate && person.hireDate >= start && person.hireDate <= end) {
        hires += 1;
      }
      if (
        person.terminationDate &&
        person.terminationDate >= start &&
        person.terminationDate <= end
      ) {
        terminations += 1;
      }
      const hired = person.hireDate && person.hireDate <= end;
      const stillHere = !person.terminationDate || person.terminationDate > end;
      if (hired && stillHere) headcount += 1;
    }
    return { month, headcount, hires, terminations };
  });
}

export function peopleByMonthToCsv(
  rows: Array<{ month: string; headcount: number; hires: number; terminations: number }>
): string {
  const lines = [csvRow(["Month", "Headcount", "New hires", "Terminations"])];
  for (const row of rows) {
    lines.push(csvRow([row.month, row.headcount, row.hires, row.terminations]));
  }
  return lines.join("\n") + "\n";
}

export function newHiresToCsv(
  rows: Array<{
    firstName: string;
    lastName: string;
    hireDate: string | null;
    jobTitle: string | null;
    department: string | null;
  }>
): string {
  const lines = [csvRow(["Name", "Hire date", "Job title", "Department"])];
  for (const row of rows) {
    lines.push(
      csvRow([
        `${row.firstName} ${row.lastName}`,
        row.hireDate,
        row.jobTitle,
        row.department,
      ])
    );
  }
  return lines.join("\n") + "\n";
}

export function timeOffLiabilityToCsv(
  rows: Array<{
    name?: string;
    policy: string | null;
    days: number;
    dailyRate: number | null;
    liability: number | null;
  }>,
  includePay: boolean
): string {
  const header = includePay
    ? ["Name", "Policy", "Days", "Daily rate", "Liability"]
    : ["Name", "Policy", "Days"];
  const lines = [csvRow(header)];
  for (const row of rows) {
    lines.push(
      includePay
        ? csvRow([row.name, row.policy, row.days, row.dailyRate, row.liability])
        : csvRow([row.name, row.policy, row.days])
    );
  }
  return lines.join("\n") + "\n";
}
