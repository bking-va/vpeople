import {
  TYPE_SPECIFIC_OFFBOARDING_TITLE,
  dueDateFromStart,
  isPeopleOps,
  normalizeOffboardingKind,
  offboardingKindForChecklistCreate,
  offboardingKindForViewer,
  offboardingTaskDisplayTitle,
  offboardingTaskVisibleOnProfile,
  overdueOpenTasks,
  redactChecklistBoardRows,
  regionFromCountry,
  templateMatchesChecklist,
} from "@/lib/checklist-match";
import { PEOPLE_OPS_CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";

describe("checklist matching", () => {
  test("covers four onboarding tracks and offboarding by region and type", () => {
    const tracks = new Set(
      PEOPLE_OPS_CHECKLIST_TEMPLATES.filter((row) => row.taskType === "onboarding").map(
        (row) => row.track
      )
    );
    expect([...tracks].sort()).toEqual(["it", "new_hire", "operations", "people_ops"]);
    const kinds = new Set(
      PEOPLE_OPS_CHECKLIST_TEMPLATES.filter((row) => row.offboardingKind).map(
        (row) => row.offboardingKind
      )
    );
    expect(kinds).toEqual(new Set(["voluntary", "involuntary", "other"]));
    const regions = new Set(
      PEOPLE_OPS_CHECKLIST_TEMPLATES.filter((row) => row.region).map((row) => row.region)
    );
    expect(regions.has("CA")).toBe(true);
    expect(regions.has("IN")).toBe(true);
    expect(regions.has("US")).toBe(true);
    const typeSpecific = PEOPLE_OPS_CHECKLIST_TEMPLATES.filter((row) => row.offboardingKind);
    expect(new Set(typeSpecific.map((row) => row.name))).toEqual(new Set(["Offboarding follow-up"]));
    expect(new Set(typeSpecific.map((row) => row.description))).toEqual(
      new Set(["Complete the offboarding follow-up in vPeople."])
    );
    expect(new Set(typeSpecific.map((row) => row.dueDaysFromStart))).toEqual(new Set([1]));
    for (const row of PEOPLE_OPS_CHECKLIST_TEMPLATES) {
      expect(row.name).not.toMatch(/voluntary|involuntary|other-type/i);
    }
  });

  test("managers without termination access do not see type-specific offboarding tasks", () => {
    expect(
      offboardingTaskVisibleOnProfile({
        offboardingKind: "involuntary",
        canViewTerminationDetails: false,
      })
    ).toBe(false);
    expect(
      offboardingTaskVisibleOnProfile({
        offboardingKind: null,
        canViewTerminationDetails: false,
      })
    ).toBe(true);
    expect(
      offboardingTaskVisibleOnProfile({
        offboardingKind: "voluntary",
        canViewTerminationDetails: true,
      })
    ).toBe(true);
  });

  test("assigned-task and board views hide termination type without access", () => {
    expect(
      offboardingKindForViewer({
        offboardingKind: "involuntary",
        canViewTerminationDetails: false,
      })
    ).toBeNull();
    expect(
      offboardingKindForViewer({
        offboardingKind: "voluntary",
        canViewTerminationDetails: true,
      })
    ).toBe("voluntary");
    const redacted = redactChecklistBoardRows(
      [
        {
          employeeId: 1,
          employeeName: "Ada",
          kind: "offboarding",
          region: "CA",
          offboardingKind: "involuntary",
          total: 2,
          completed: 1,
          overdue: 1,
          percent: 50,
          tasks: [
            {
              id: 1,
              title: "Revoke accounts",
              status: "completed",
              dueDate: "2026-01-01",
              track: "it",
              assignedToId: 9,
              offboardingKind: null,
            },
            {
              id: 2,
              title: "Involuntary access freeze",
              status: "pending",
              dueDate: "2026-01-01",
              track: "people_ops",
              assignedToId: 9,
              offboardingKind: "involuntary",
            },
          ],
        },
      ],
      false,
      "2026-01-02"
    );
    expect(redacted[0].offboardingKind).toBeNull();
    expect(redacted[0].tasks).toHaveLength(1);
    expect(redacted[0].tasks[0].title).toBe("Revoke accounts");
    expect(redacted[0].total).toBe(1);
    expect(redacted[0].completed).toBe(1);
    expect(redacted[0].overdue).toBe(0);
    expect(redacted[0].percent).toBe(100);
    expect(
      new Set(
        PEOPLE_OPS_CHECKLIST_TEMPLATES.filter((row) => row.offboardingKind).map(
          (row) => row.assignedToRole
        )
      )
    ).toEqual(new Set(["people_ops"]));
    expect(
      offboardingTaskDisplayTitle({
        title: "Involuntary access freeze",
        offboardingKind: "involuntary",
        canViewTerminationDetails: false,
      })
    ).toBe(TYPE_SPECIFIC_OFFBOARDING_TITLE);
  });

  test("matches region-specific offboarding and skips other regions", () => {
    const canadaRoe = {
      taskType: "offboarding",
      track: "people_ops" as const,
      region: "CA",
      offboardingKind: null,
    };
    expect(
      templateMatchesChecklist(canadaRoe, {
        kind: "offboarding",
        region: "CA",
        offboardingKind: "voluntary",
      })
    ).toBe(true);
    expect(
      templateMatchesChecklist(canadaRoe, {
        kind: "offboarding",
        region: "IN",
        offboardingKind: "voluntary",
      })
    ).toBe(false);
  });

  test("maps countries and termination types without inventing employee data", () => {
    expect(regionFromCountry("Canada")).toBe("CA");
    expect(regionFromCountry("India")).toBe("IN");
    expect(regionFromCountry("United States")).toBe("US");
    expect(normalizeOffboardingKind("Voluntary")).toBe("voluntary");
    expect(normalizeOffboardingKind("involuntary")).toBe("involuntary");
    expect(normalizeOffboardingKind("mutual")).toBe("other");
    expect(dueDateFromStart("2026-01-10", 5)).toBe("2026-01-15");
    expect(
      overdueOpenTasks(
        [
          { status: "pending", dueDate: "2026-01-01" },
          { status: "completed", dueDate: "2026-01-01" },
        ],
        "2026-01-02"
      )
    ).toBe(1);
  });

  test("offboarding checklist creation ignores client type and needs termination access", () => {
    expect(
      offboardingKindForChecklistCreate({
        kind: "offboarding",
        canViewTerminationDetails: false,
        storedTerminationType: "voluntary",
      })
    ).toEqual({ ok: false });
    expect(
      offboardingKindForChecklistCreate({
        kind: "offboarding",
        canViewTerminationDetails: true,
        storedTerminationType: "involuntary",
      })
    ).toEqual({ ok: true, offboardingKind: "involuntary" });
    expect(
      offboardingKindForChecklistCreate({
        kind: "onboarding",
        canViewTerminationDetails: false,
      })
    ).toEqual({ ok: true });
  });

  test("People Ops is full_admin or canManageUsers", () => {
    expect(isPeopleOps({ accessLevel: "employee" })).toBe(false);
    expect(isPeopleOps({ accessLevel: "full_admin" })).toBe(true);
    expect(isPeopleOps({ accessLevel: "manager", canManageUsers: true })).toBe(true);
  });
});
