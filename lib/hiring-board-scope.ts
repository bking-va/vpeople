export function candidatesVisibleOnBoard<
  T extends { jobOpeningId: number | null },
>(rows: T[], visible: Set<number> | "all"): T[] {
  if (visible === "all") return rows;
  return rows.filter(
    (row) => row.jobOpeningId != null && visible.has(row.jobOpeningId)
  );
}
