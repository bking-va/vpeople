import {
  PEOPLE_OPS_CUSTOM_FIELDS,
  peopleOpsCustomFieldNames,
} from "@/lib/people-ops-custom-fields";

describe("People Ops custom field definitions", () => {
  test("seeds the BambooHR Part B fields People Ops uses", () => {
    expect(peopleOpsCustomFieldNames()).toEqual([
      "Social House",
      "Chennai HQ meal preference",
      "Vendasta ID",
      "GitHub",
      "Google ID",
      "Secondary languages",
      "In scope for Yesware SOC II",
      "Assigned buddy",
      "Shift",
    ]);
  });

  test("uses stable vpeople:part-b keys and never marks fields required", () => {
    for (const field of PEOPLE_OPS_CUSTOM_FIELDS) {
      expect(field.bambooId.startsWith("vpeople:part-b:")).toBe(true);
      expect(field.isRequired).toBe(false);
      expect(field.entityType).toBe("employee");
    }
    const keys = PEOPLE_OPS_CUSTOM_FIELDS.map((field) => field.bambooId);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
