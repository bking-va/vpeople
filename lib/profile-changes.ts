import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  emergencyContacts,
  employees,
  profileChangeRequests,
} from "@/lib/db/schema";
import { createAuditLog } from "@/lib/audit";
import { employeeInScope, scopedEmployeeIds, type EmployeeScopeViewer } from "@/lib/employee-scope";
import { sanitizePersonNameFields } from "@/lib/person-name";
import {
  applyEmployeePatchFromPayload,
  canReviewProfileChange,
  canSubmitProfileChange,
  isProfileChangeGroup,
  profileChangeTimelineDetail,
  profileChangeVisibleOnTimeline,
  sanitizeProfileChangePayload,
  stripSensitiveSelfServiceKeys,
  type ProfileChangeGroup,
  type ProfileChangeStatus,
} from "@/lib/self-service";

export type ProfileChangeRow = typeof profileChangeRequests.$inferSelect;

async function snapshotCurrentValues(
  employeeId: number,
  group: ProfileChangeGroup
): Promise<Record<string, unknown>> {
  if (group === "emergency_contacts") {
    const rows = await db
      .select({
        name: emergencyContacts.name,
        relationship: emergencyContacts.relationship,
        phone: emergencyContacts.phone,
        alternatePhone: emergencyContacts.alternatePhone,
        email: emergencyContacts.email,
        isPrimary: emergencyContacts.isPrimary,
      })
      .from(emergencyContacts)
      .where(eq(emergencyContacts.employeeId, employeeId));
    return sanitizeProfileChangePayload("emergency_contacts", { contacts: rows });
  }

  const [employee] = await db
    .select({
      preferredName: employees.preferredName,
      pronouns: employees.pronouns,
      workPhone: employees.workPhone,
      extension: employees.extension,
      mobilePhone: employees.mobilePhone,
      homePhone: employees.homePhone,
      addressStreet1: employees.addressStreet1,
      addressStreet2: employees.addressStreet2,
      addressCity: employees.addressCity,
      addressProvince: employees.addressProvince,
      addressPostalCode: employees.addressPostalCode,
      addressCountry: employees.addressCountry,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  return sanitizeProfileChangePayload(group, (employee ?? {}) as Record<string, unknown>);
}

export async function submitProfileChange(opts: {
  employeeId: number;
  actorId: number;
  isSelf: boolean;
  group: string;
  payload: Record<string, unknown>;
}): Promise<
  | { ok: true; request: ProfileChangeRow }
  | { ok: false; status: number; error: string }
> {
  if (!canSubmitProfileChange({ isSelf: opts.isSelf })) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  if (opts.actorId !== opts.employeeId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  if (!isProfileChangeGroup(opts.group)) {
    return { ok: false, status: 400, error: "Unknown change type" };
  }

  let payload = sanitizeProfileChangePayload(opts.group, opts.payload);
  if (Object.keys(payload).length === 0) {
    return { ok: false, status: 400, error: "Nothing to change" };
  }
  try {
    payload = sanitizePersonNameFields(payload);
  } catch (error) {
    return {
      ok: false,
      status: 400,
      error: error instanceof Error ? error.message : "Invalid name",
    };
  }

  const [pending] = await db
    .select({ id: profileChangeRequests.id })
    .from(profileChangeRequests)
    .where(
      and(
        eq(profileChangeRequests.employeeId, opts.employeeId),
        eq(profileChangeRequests.fieldGroup, opts.group),
        eq(profileChangeRequests.status, "pending")
      )
    )
    .limit(1);
  if (pending) {
    return {
      ok: false,
      status: 409,
      error: "A pending request for this information is already in review",
    };
  }

  const previousValues = await snapshotCurrentValues(opts.employeeId, opts.group);
  const [row] = await db
    .insert(profileChangeRequests)
    .values({
      employeeId: opts.employeeId,
      requestedById: opts.actorId,
      fieldGroup: opts.group,
      payload,
      previousValues,
      status: "pending",
    })
    .returning();

  await createAuditLog({
    employeeId: opts.actorId,
    action: "profile_change_submitted",
    entityType: "profile_change_request",
    entityId: String(row.id),
    changes: stripSensitiveSelfServiceKeys({
      fieldGroup: opts.group,
      payload,
    }),
  });

  return { ok: true, request: row };
}

export async function listProfileChanges(opts: {
  employeeId: number;
  viewer: EmployeeScopeViewer;
  isSelf: boolean;
  canReview: boolean;
}): Promise<ProfileChangeRow[]> {
  if (!opts.isSelf && !opts.canReview) return [];
  const allowed = await scopedEmployeeIds(opts.viewer);
  if (!employeeInScope(opts.employeeId, allowed)) return [];
  return db
    .select()
    .from(profileChangeRequests)
    .where(eq(profileChangeRequests.employeeId, opts.employeeId))
    .orderBy(desc(profileChangeRequests.createdAt));
}

class ReviewConflictError extends Error {
  constructor() {
    super("This request was already reviewed");
  }
}

class ApplyFailedError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type ProfileChangeWriter = {
  delete: typeof db.delete;
  insert: typeof db.insert;
  update: typeof db.update;
};

async function applyApprovedChange(
  row: ProfileChangeRow,
  tx: ProfileChangeWriter
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isProfileChangeGroup(row.fieldGroup)) {
    return { ok: false, status: 400, error: "Unknown change type" };
  }
  const payload = sanitizeProfileChangePayload(row.fieldGroup, row.payload);

  if (row.fieldGroup === "emergency_contacts") {
    const contacts = Array.isArray(payload.contacts) ? payload.contacts : [];
    await tx
      .delete(emergencyContacts)
      .where(eq(emergencyContacts.employeeId, row.employeeId));
    if (contacts.length > 0) {
      await tx.insert(emergencyContacts).values(
        contacts.map((contact) => ({
          employeeId: row.employeeId,
          name: String(contact.name ?? ""),
          relationship:
            typeof contact.relationship === "string" ? contact.relationship : null,
          phone: String(contact.phone ?? ""),
          alternatePhone:
            typeof contact.alternatePhone === "string" ? contact.alternatePhone : null,
          email: typeof contact.email === "string" ? contact.email : null,
          isPrimary: contact.isPrimary === true,
        }))
      );
    }
    return { ok: true };
  }

  const patch = applyEmployeePatchFromPayload(row.fieldGroup, payload);
  if (Object.keys(patch).length === 0) {
    return { ok: false, status: 400, error: "Nothing to apply" };
  }
  await tx
    .update(employees)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(employees.id, row.employeeId));
  return { ok: true };
}

export async function reviewProfileChange(opts: {
  requestId: number;
  actorId: number;
  viewer: EmployeeScopeViewer;
  action: "approve" | "reject";
  notes?: string | null;
}): Promise<
  | { ok: true; request: ProfileChangeRow }
  | { ok: false; status: number; error: string }
> {
  if (
    !canReviewProfileChange({
      accessLevel: opts.viewer.accessLevel,
      canManageUsers: opts.viewer.canManageUsers,
    })
  ) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const [row] = await db
    .select()
    .from(profileChangeRequests)
    .where(eq(profileChangeRequests.id, opts.requestId))
    .limit(1);
  if (!row) return { ok: false, status: 404, error: "Not found" };

  const allowed = await scopedEmployeeIds(opts.viewer);
  if (!employeeInScope(row.employeeId, allowed)) {
    return { ok: false, status: 404, error: "Not found" };
  }
  if (row.status !== "pending") {
    return { ok: false, status: 409, error: "This request was already reviewed" };
  }

  const status: ProfileChangeStatus = opts.action === "approve" ? "approved" : "rejected";
  try {
    const updated = await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(profileChangeRequests)
        .set({
          status,
          reviewedById: opts.actorId,
          reviewedAt: new Date(),
          reviewNotes: opts.notes?.trim() || null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(profileChangeRequests.id, opts.requestId),
            eq(profileChangeRequests.status, "pending")
          )
        )
        .returning();
      if (!claimed) {
        throw new ReviewConflictError();
      }
      if (opts.action === "approve") {
        const applied = await applyApprovedChange(claimed, tx);
        if (!applied.ok) {
          throw new ApplyFailedError(applied.status, applied.error);
        }
      }
      await createAuditLog({
        employeeId: opts.actorId,
        action:
          opts.action === "approve"
            ? "profile_change_approved"
            : "profile_change_rejected",
        entityType: "profile_change_request",
        entityId: String(opts.requestId),
        changes: stripSensitiveSelfServiceKeys({
          fieldGroup: claimed.fieldGroup,
          payload: claimed.payload,
          previousValues: claimed.previousValues,
          status,
        }),
        tx,
      });
      return claimed;
    });
    return { ok: true, request: updated };
  } catch (error) {
    if (error instanceof ReviewConflictError) {
      return { ok: false, status: 409, error: error.message };
    }
    if (error instanceof ApplyFailedError) {
      return { ok: false, status: error.status, error: error.message };
    }
    throw error;
  }
}

export function profileChangeEvents(
  rows: Array<Pick<ProfileChangeRow, "id" | "fieldGroup" | "status" | "payload" | "createdAt" | "reviewedAt">>,
  opts: { canSeePayload: boolean } = { canSeePayload: false }
) {
  return rows
    .filter((row) =>
      profileChangeVisibleOnTimeline({
        status: row.status,
        canSeePayload: opts.canSeePayload,
      })
    )
    .map((row) => ({
      id: `profile-change-${row.id}`,
      date: (row.reviewedAt ?? row.createdAt).toISOString().slice(0, 10),
      kind: "profile_change" as const,
      title:
        row.status === "pending"
          ? "Profile change requested"
          : row.status === "approved"
            ? "Profile change approved"
            : "Profile change rejected",
      detail: profileChangeTimelineDetail({
        group: row.fieldGroup,
        status: row.status,
        payload: opts.canSeePayload ? row.payload : {},
        includePayload: opts.canSeePayload,
      }),
    }));
}
