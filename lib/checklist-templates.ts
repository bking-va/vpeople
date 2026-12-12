import type { ChecklistRegion, ChecklistTrack, OffboardingKind } from "@/lib/checklist-match";

export type ChecklistTemplateSeed = {
  name: string;
  taskType: "onboarding" | "offboarding";
  description: string;
  assignedToRole: "people_ops" | "operations" | "it" | "manager" | "employee";
  dueDaysFromStart: number;
  orderIndex: number;
  track: ChecklistTrack;
  region: ChecklistRegion | null;
  offboardingKind: OffboardingKind | null;
};

const onboarding = (
  track: ChecklistTrack,
  orderIndex: number,
  name: string,
  description: string,
  assignedToRole: ChecklistTemplateSeed["assignedToRole"],
  dueDaysFromStart: number
): ChecklistTemplateSeed => ({
  name,
  taskType: "onboarding",
  description,
  assignedToRole,
  dueDaysFromStart,
  orderIndex,
  track,
  region: null,
  offboardingKind: null,
});

const offboarding = (
  track: ChecklistTrack,
  orderIndex: number,
  name: string,
  description: string,
  assignedToRole: ChecklistTemplateSeed["assignedToRole"],
  dueDaysFromStart: number,
  region: ChecklistRegion | null,
  offboardingKind: OffboardingKind | null
): ChecklistTemplateSeed => ({
  name,
  taskType: "offboarding",
  description,
  assignedToRole,
  dueDaysFromStart,
  orderIndex,
  track,
  region,
  offboardingKind,
});

/** In-app checklist definitions. Seeding them does not create employee tasks. */
export const PEOPLE_OPS_CHECKLIST_TEMPLATES: ChecklistTemplateSeed[] = [
  onboarding("people_ops", 1, "Confirm start date and workspace", "Confirm the hire date, manager, and first-week plan in vPeople.", "people_ops", 1),
  onboarding("people_ops", 2, "Assign a buddy", "Record the assigned buddy on the new hire profile.", "people_ops", 3),
  onboarding("people_ops", 3, "Collect signed new-hire documents", "Check that required signatures are complete in vPeople.", "people_ops", 7),
  onboarding("operations", 4, "Desk and building access", "Arrange desk, keys, and building access for the start date.", "operations", 3),
  onboarding("operations", 5, "Welcome kit", "Prepare office supplies or remote kit.", "operations", 5),
  onboarding("it", 6, "Provision laptop", "Order and image a laptop for the start date.", "it", 5),
  onboarding("it", 7, "Create accounts", "Create required accounts. Do this in-app; do not email the hire from vPeople.", "it", 5),
  onboarding("new_hire", 8, "Complete profile", "Fill in emergency contacts and personal details in vPeople.", "employee", 7),
  onboarding("new_hire", 9, "Read the handbook", "Open the company handbook from Files and mark this task done.", "employee", 14),

  offboarding("people_ops", 10, "Schedule exit conversation", "Hold the exit conversation in person or in a meeting. No employee email from vPeople.", "people_ops", 1, null, null),
  offboarding("people_ops", 11, "Collect signed exit documents", "Confirm signatures and letters are on the profile.", "people_ops", 7, null, null),
  offboarding("it", 12, "Revoke accounts", "Disable accounts on the last day.", "it", 0, null, null),
  offboarding("operations", 13, "Collect equipment", "Collect laptop, keys, and badges.", "operations", 1, null, null),
  offboarding("people_ops", 14, "Canada ROE packet", "Complete ROE-related steps for a Canada leaver.", "people_ops", 5, "CA", null),
  offboarding("people_ops", 15, "India clearance", "Complete India HQ clearance notes in vPeople.", "people_ops", 5, "IN", null),
  offboarding("people_ops", 16, "US offboarding notes", "Complete US offboarding notes in vPeople.", "people_ops", 5, "US", null),
  offboarding("people_ops", 17, "Voluntary knowledge transfer", "Ask the manager to record a handoff in vPeople.", "manager", 3, null, "voluntary"),
  offboarding("people_ops", 18, "Involuntary access freeze", "Confirm access is frozen on the notice date.", "it", 0, null, "involuntary"),
  offboarding("people_ops", 19, "Other-type offboarding notes", "Record the offboarding type notes on the profile.", "people_ops", 2, null, "other"),
];
