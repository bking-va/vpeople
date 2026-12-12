export type PeopleOpsCustomFieldSeed = {
  bambooId: string;
  name: string;
  fieldType: "text" | "textarea" | "checkbox" | "select";
  entityType: "employee";
  section: "personal" | "job";
  options: string | null;
  isRequired: false;
  orderIndex: number;
  visibility: "everyone" | "manager_hr" | "hr_only";
};

/** BambooHR Part B fields People Ops uses. Definitions only — no employee values. */
export const PEOPLE_OPS_CUSTOM_FIELDS: PeopleOpsCustomFieldSeed[] = [
  {
    bambooId: "vpeople:part-b:social-house",
    name: "Social House",
    fieldType: "text",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 20,
    visibility: "everyone",
  },
  {
    bambooId: "vpeople:part-b:chennai-hq-meal-preference",
    name: "Chennai HQ meal preference",
    fieldType: "text",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 21,
    visibility: "hr_only",
  },
  {
    bambooId: "vpeople:part-b:vendasta-id",
    name: "Vendasta ID",
    fieldType: "text",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 22,
    visibility: "hr_only",
  },
  {
    bambooId: "vpeople:part-b:github",
    name: "GitHub",
    fieldType: "text",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 23,
    visibility: "everyone",
  },
  {
    bambooId: "vpeople:part-b:google-id",
    name: "Google ID",
    fieldType: "text",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 24,
    visibility: "hr_only",
  },
  {
    bambooId: "vpeople:part-b:secondary-languages",
    name: "Secondary languages",
    fieldType: "textarea",
    entityType: "employee",
    section: "personal",
    options: null,
    isRequired: false,
    orderIndex: 25,
    visibility: "everyone",
  },
  {
    bambooId: "vpeople:part-b:yesware-soc-ii",
    name: "In scope for Yesware SOC II",
    fieldType: "checkbox",
    entityType: "employee",
    section: "job",
    options: null,
    isRequired: false,
    orderIndex: 26,
    visibility: "hr_only",
  },
  {
    bambooId: "vpeople:part-b:assigned-buddy",
    name: "Assigned buddy",
    fieldType: "text",
    entityType: "employee",
    section: "job",
    options: null,
    isRequired: false,
    orderIndex: 27,
    visibility: "manager_hr",
  },
  {
    bambooId: "vpeople:part-b:shift",
    name: "Shift",
    fieldType: "text",
    entityType: "employee",
    section: "job",
    options: null,
    isRequired: false,
    orderIndex: 28,
    visibility: "manager_hr",
  },
];

export function peopleOpsCustomFieldNames(): string[] {
  return PEOPLE_OPS_CUSTOM_FIELDS.map((field) => field.name);
}
