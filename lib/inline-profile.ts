export const INLINE_PROFILE_FIELDS = [
  "preferredName",
  "workPhone",
  "extension",
  "mobilePhone",
  "linkedInUrl",
  "githubUrl",
  "firstName",
  "lastName",
] as const;

export type InlineProfileField = (typeof INLINE_PROFILE_FIELDS)[number];

export type InlineEditActor = {
  isSelf: boolean;
  canManageUsers: boolean;
};

export function canInlineEditProfile(actor: InlineEditActor): boolean {
  return actor.isSelf || actor.canManageUsers;
}

export function allowedInlineProfilePatch(
  data: Record<string, unknown>,
  actor: InlineEditActor
): Partial<Record<InlineProfileField, string>> {
  if (!canInlineEditProfile(actor)) return {};
  const patch: Partial<Record<InlineProfileField, string>> = {};
  for (const field of INLINE_PROFILE_FIELDS) {
    if (!(field in data)) continue;
    const value = data[field];
    if (value == null) continue;
    if (typeof value !== "string") continue;
    if ((field === "firstName" || field === "lastName") && !actor.canManageUsers && !actor.isSelf) {
      continue;
    }
    patch[field] = value;
  }
  return patch;
}

export const HISTORY_ENTITIES = ["job", "status", "compensation"] as const;
