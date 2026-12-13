import { isPeopleOps, type AccessLevel } from "@/lib/authz";

export const PROFILE_CHANGE_GROUPS = [
  "preferred_name",
  "pronouns",
  "phone",
  "address",
  "emergency_contacts",
] as const;

export type ProfileChangeGroup = (typeof PROFILE_CHANGE_GROUPS)[number];

export const PROFILE_CHANGE_STATUSES = ["pending", "approved", "rejected"] as const;
export type ProfileChangeStatus = (typeof PROFILE_CHANGE_STATUSES)[number];

export const SENSITIVE_SELF_SERVICE_KEYS = [
  "sin",
  "ssn",
  "socialInsuranceNumber",
  "socialSecurityNumber",
  "bankAccount",
  "bankRouting",
  "iban",
  "swift",
  "payRate",
  "salary",
  "compensation",
  "bonus",
  "birthDate",
  "dateOfBirth",
  "dob",
] as const;

const SENSITIVE_KEY_SET = new Set(
  SENSITIVE_SELF_SERVICE_KEYS.map((key) => key.toLowerCase())
);

const STRING_FIELDS: Record<Exclude<ProfileChangeGroup, "emergency_contacts">, readonly string[]> =
  {
    preferred_name: ["preferredName"],
    pronouns: ["pronouns"],
    phone: ["workPhone", "extension", "mobilePhone", "homePhone"],
    address: [
      "addressStreet1",
      "addressStreet2",
      "addressCity",
      "addressProvince",
      "addressPostalCode",
      "addressCountry",
    ],
  };

const EMERGENCY_CONTACT_FIELDS = [
  "name",
  "relationship",
  "phone",
  "alternatePhone",
  "email",
  "isPrimary",
] as const;

const GROUP_LABEL: Record<ProfileChangeGroup, string> = {
  preferred_name: "preferred name",
  pronouns: "pronouns",
  phone: "phone",
  address: "address",
  emergency_contacts: "emergency contacts",
};

const FIELD_LABEL: Record<string, string> = {
  preferredName: "Preferred name",
  pronouns: "Pronouns",
  workPhone: "Work phone",
  extension: "Extension",
  mobilePhone: "Mobile phone",
  homePhone: "Home phone",
  addressStreet1: "Street",
  addressStreet2: "Street 2",
  addressCity: "City",
  addressProvince: "Province / state",
  addressPostalCode: "Postal code",
  addressCountry: "Country",
};

export function isProfileChangeGroup(value: string): value is ProfileChangeGroup {
  return (PROFILE_CHANGE_GROUPS as readonly string[]).includes(value);
}

export function canSubmitProfileChange(actor: {
  isSelf: boolean;
  canManageUsers?: boolean;
  accessLevel?: AccessLevel;
}): boolean {
  return actor.isSelf === true;
}

export function canReviewProfileChange(actor: {
  accessLevel: AccessLevel;
  canManageUsers?: boolean;
}): boolean {
  return isPeopleOps({
    accessLevel: actor.accessLevel,
    canManageUsers: actor.canManageUsers,
  });
}

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_SET.has(key.toLowerCase());
}

export function stripSensitiveSelfServiceKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripSensitiveSelfServiceKeys);
  }
  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) continue;
      next[key] = stripSensitiveSelfServiceKeys(nested);
    }
    return next;
  }
  return value;
}

function pickStringFields(
  source: Record<string, unknown>,
  keys: readonly string[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    if (!(key in source)) continue;
    if (isSensitiveKey(key)) continue;
    const value = source[key];
    if (value == null) {
      out[key] = "";
      continue;
    }
    if (typeof value !== "string") continue;
    out[key] = value;
  }
  return out;
}

function sanitizeEmergencyContacts(raw: unknown): Record<string, unknown> {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { contacts?: unknown }).contacts)
      ? (raw as { contacts: unknown[] }).contacts
      : [];
  const contacts: Record<string, unknown>[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const contact: Record<string, unknown> = {};
    for (const key of EMERGENCY_CONTACT_FIELDS) {
      if (!(key in row) || isSensitiveKey(key)) continue;
      const value = row[key];
      if (key === "isPrimary") {
        contact[key] = value === true || value === "true";
        continue;
      }
      if (value == null) {
        contact[key] = "";
        continue;
      }
      if (typeof value !== "string") continue;
      contact[key] = value;
    }
    if (typeof contact.name !== "string" || !contact.name.trim()) continue;
    if (typeof contact.phone !== "string" || !contact.phone.trim()) continue;
    contacts.push(contact);
  }
  if (contacts.length === 0) return {};
  return { contacts };
}

export function sanitizeProfileChangePayload(
  group: string,
  data: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (!isProfileChangeGroup(group) || !data || typeof data !== "object") {
    return {};
  }
  const cleaned = stripSensitiveSelfServiceKeys(data) as Record<string, unknown>;
  if (group === "emergency_contacts") {
    return sanitizeEmergencyContacts(cleaned);
  }
  return pickStringFields(cleaned, STRING_FIELDS[group]);
}

export function applyEmployeePatchFromPayload(
  group: ProfileChangeGroup,
  payload: Record<string, unknown>
): Record<string, string> {
  if (group === "emergency_contacts") return {};
  return pickStringFields(payload, STRING_FIELDS[group]);
}

export function canSeeProfileChangePayload(opts: {
  isSelf: boolean;
  canReview: boolean;
}): boolean {
  return opts.isSelf === true || opts.canReview === true;
}

/** Managers and viewing roles only see approved history, never pending/rejected values. */
export function profileChangeVisibleOnTimeline(opts: {
  status: string;
  canSeePayload: boolean;
}): boolean {
  if (opts.canSeePayload) return true;
  return opts.status === "approved";
}

export function profileChangeTimelineDetail(opts: {
  group: string;
  status: string;
  payload: Record<string, unknown> | null | undefined;
  includePayload?: boolean;
}): string {
  const group = isProfileChangeGroup(opts.group) ? opts.group : "preferred_name";
  const status = opts.status.replaceAll("_", " ");
  if (opts.includePayload === false) {
    return `${status} · ${GROUP_LABEL[group]}`;
  }
  const payload = sanitizeProfileChangePayload(group, opts.payload ?? {});
  if (group === "emergency_contacts") {
    const contacts = Array.isArray(payload.contacts) ? payload.contacts : [];
    const preview = contacts
      .map((contact) => {
        const name = typeof contact.name === "string" ? contact.name : "";
        const phone = typeof contact.phone === "string" ? contact.phone : "";
        return [name, phone].filter(Boolean).join(" ");
      })
      .filter(Boolean)
      .join("; ");
    return preview
      ? `${status} · ${GROUP_LABEL[group]}: ${preview}`
      : `${status} · ${GROUP_LABEL[group]}`;
  }
  const bits = Object.entries(payload)
    .filter(([, value]) => typeof value === "string" && value.trim())
    .map(([, value]) => value as string);
  const preview = bits.slice(0, 3).join(", ");
  return preview
    ? `${status} · ${GROUP_LABEL[group]}: ${preview}`
    : `${status} · ${GROUP_LABEL[group]}`;
}

export function profileChangeTitle(group: string): string {
  const label = isProfileChangeGroup(group) ? GROUP_LABEL[group] : "profile";
  return `Profile change · ${label}`;
}

function displayValue(value: unknown): string {
  if (value == null) return "(empty)";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value.trim() || "(empty)";
  return String(value);
}

function formatContact(contact: Record<string, unknown> | undefined): string {
  if (!contact) return "(none)";
  return [
    displayValue(contact.name),
    displayValue(contact.relationship),
    displayValue(contact.phone),
    `alt ${displayValue(contact.alternatePhone)}`,
    displayValue(contact.email),
    contact.isPrimary === true ? "Primary" : "Not primary",
  ].join(" · ");
}

export function profileChangeFieldDiffs(opts: {
  group: string;
  payload: Record<string, unknown> | null | undefined;
  previousValues?: Record<string, unknown> | null;
}): Array<{ label: string; from: string; to: string }> {
  const group = isProfileChangeGroup(opts.group) ? opts.group : "preferred_name";
  const next = sanitizeProfileChangePayload(group, opts.payload ?? {});
  const prev = sanitizeProfileChangePayload(group, opts.previousValues ?? {});
  if (group === "emergency_contacts") {
    const nextContacts = Array.isArray(next.contacts) ? next.contacts : [];
    const prevContacts = Array.isArray(prev.contacts) ? prev.contacts : [];
    const count = Math.max(nextContacts.length, prevContacts.length, 1);
    return Array.from({ length: count }, (_, index) => ({
      label: count === 1 ? "Emergency contact" : `Emergency contact ${index + 1}`,
      from: formatContact(prevContacts[index] as Record<string, unknown> | undefined),
      to: formatContact(nextContacts[index] as Record<string, unknown> | undefined),
    }));
  }
  const keys = STRING_FIELDS[group];
  return keys
    .filter((key) => key in next || key in prev)
    .map((key) => ({
      label: FIELD_LABEL[key] ?? key,
      from: displayValue(prev[key]),
      to: displayValue(next[key]),
    }));
}

export function profileChangeReviewSummary(opts: {
  group: string;
  payload: Record<string, unknown> | null | undefined;
  previousValues?: Record<string, unknown> | null;
}): string {
  return profileChangeFieldDiffs(opts)
    .map((row) => `${row.label}: ${row.from} → ${row.to}`)
    .join(" · ");
}
