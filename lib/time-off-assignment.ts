export type PolicyAssignmentTarget = {
  locationId: number | null | undefined;
  employeeGroupId: number | null | undefined;
};

export type PolicyAssignmentRule = {
  locationId: number | null | undefined;
  employeeGroupId: number | null | undefined;
};

export function employeeMatchesPolicyAssignment(
  employee: PolicyAssignmentTarget,
  assignment: PolicyAssignmentRule
): boolean {
  if (assignment.locationId == null || employee.locationId == null) {
    return false;
  }
  if (employee.locationId !== assignment.locationId) {
    return false;
  }
  if (assignment.employeeGroupId == null) {
    return true;
  }
  return employee.employeeGroupId === assignment.employeeGroupId;
}

export function scopeWhosOutRows<T extends { employeeId: number | null }>(
  rows: T[],
  allowed: Set<number> | "all"
): T[] {
  if (allowed === "all") return rows;
  return rows.filter(
    (row) => typeof row.employeeId === "number" && allowed.has(row.employeeId)
  );
}

/** Existing Bamboo/imported balances are never overwritten. */
export function employeeIdsNeedingBalances(
  matchingEmployeeIds: number[],
  existingBalanceEmployeeIds: Iterable<number>
): number[] {
  const have = new Set(existingBalanceEmployeeIds);
  return matchingEmployeeIds.filter((id) => !have.has(id));
}
