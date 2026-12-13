import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  employees,
  timeOffBalances,
  timeOffPolicies,
  timeOffPolicyAssignments,
} from "@/lib/db/schema";
import {
  employeeIdsNeedingBalances,
  employeeMatchesPolicyAssignment,
} from "@/lib/time-off-assignment";
import { createAuditLog } from "@/lib/audit";

export async function assignPolicyToLocation(opts: {
  policyId: number;
  locationId: number;
  employeeGroupId: number | null;
  actorId: number;
}) {
  const [policy] = await db
    .select({
      id: timeOffPolicies.id,
      employeeGroupId: timeOffPolicies.employeeGroupId,
    })
    .from(timeOffPolicies)
    .where(eq(timeOffPolicies.id, opts.policyId))
    .limit(1);
  if (!policy) {
    return { ok: false as const, status: 404, error: "Policy not found" };
  }

  const groupId = opts.employeeGroupId ?? policy.employeeGroupId ?? null;

  const existing = await db
    .select({ id: timeOffPolicyAssignments.id })
    .from(timeOffPolicyAssignments)
    .where(
      and(
        eq(timeOffPolicyAssignments.policyId, opts.policyId),
        eq(timeOffPolicyAssignments.locationId, opts.locationId)
      )
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(timeOffPolicyAssignments)
      .set({
        employeeGroupId: groupId,
        updatedAt: new Date(),
      })
      .where(eq(timeOffPolicyAssignments.id, existing[0].id));
  } else {
    await db.insert(timeOffPolicyAssignments).values({
      policyId: opts.policyId,
      locationId: opts.locationId,
      employeeGroupId: groupId,
    });
  }

  const locationEmployees = await db
    .select({
      id: employees.id,
      locationId: employees.locationId,
      employeeGroupId: employees.employeeGroupId,
    })
    .from(employees)
    .where(eq(employees.locationId, opts.locationId));

  const matching = locationEmployees.filter((employee) =>
    employeeMatchesPolicyAssignment(employee, {
      locationId: opts.locationId,
      employeeGroupId: groupId,
    })
  );

  const existingBalances = await db
    .select({ employeeId: timeOffBalances.employeeId })
    .from(timeOffBalances)
    .where(eq(timeOffBalances.policyId, opts.policyId));

  const toCreate = employeeIdsNeedingBalances(
    matching.map((employee) => employee.id),
    existingBalances.map((row) => row.employeeId)
  );

  if (toCreate.length > 0) {
    await db.insert(timeOffBalances).values(
      toCreate.map((employeeId) => ({
        employeeId,
        policyId: opts.policyId,
        balance: "0",
        sourceBalance: "0",
      }))
    );
  }

  await createAuditLog({
    employeeId: opts.actorId,
    action: "employee_updated",
    entityType: "time_off_policy_assignment",
    entityId: String(opts.policyId),
    changes: {
      locationId: opts.locationId,
      employeeGroupId: groupId,
      balancesCreated: toCreate.length,
    },
  });

  return {
    ok: true as const,
    matched: matching.length,
    balancesCreated: toCreate.length,
    reusedExisting: matching.length - toCreate.length,
  };
}
