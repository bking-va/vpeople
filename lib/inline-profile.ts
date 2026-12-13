export const INLINE_PROFILE_FIELDS = [
  "preferredName",
  "pronouns",
  "workPhone",
  "extension",
  "mobilePhone",
  "linkedInUrl",
  "githubUrl",
  "firstName",
  "lastName",
] as const;

/** Immediate self-edits. Personal info that People Ops must review is omitted. */
export const SELF_INLINE_PROFILE_FIELDS = ["linkedInUrl", "githubUrl"] as const;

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
  const allowed: readonly InlineProfileField[] = actor.canManageUsers
    ? INLINE_PROFILE_FIELDS
    : SELF_INLINE_PROFILE_FIELDS;
  const patch: Partial<Record<InlineProfileField, string>> = {};
  for (const field of allowed) {
    if (!(field in data)) continue;
    const value = data[field];
    if (value == null) continue;
    if (typeof value !== "string") continue;
    patch[field] = value;
  }
  return patch;
}

export const HISTORY_ENTITIES = ["job", "status", "compensation"] as const;
