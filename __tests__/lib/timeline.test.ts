import {
  compensationTimelineDetail,
  includeTimelineKind,
  mergeTimelineEvents,
  visibleTimelineTaskEvents,
  type TimelineEvent,
} from "@/lib/timeline-events";
import { allowedInlineProfilePatch, canInlineEditProfile } from "@/lib/inline-profile";
import { TYPE_SPECIFIC_OFFBOARDING_TITLE } from "@/lib/checklist-match";

describe("timeline merge", () => {
  test("sorts by date descending and keeps kinds stable", () => {
    const events: TimelineEvent[] = [
      { id: "hire", date: "2020-01-01", kind: "hire", title: "Hired", detail: null },
      { id: "job-1", date: "2024-06-01", kind: "job", title: "Engineer", detail: null },
      { id: "comp-1", date: "2024-06-01", kind: "compensation", title: "Compensation change", detail: "salary" },
      { id: "doc-1", date: "2023-03-01", kind: "document", title: "Offer", detail: "signed" },
    ];
    expect(mergeTimelineEvents(events).map((event) => event.id)).toEqual([
      "comp-1",
      "job-1",
      "doc-1",
      "hire",
    ]);
  });

  test("managers without document access do not get document or signature events", () => {
    const access = {
      canViewCompensation: false,
      canViewDocuments: false,
      canViewStatusHistory: true,
    };
    expect(includeTimelineKind("document", access)).toBe(false);
    expect(includeTimelineKind("signature", access)).toBe(false);
    expect(includeTimelineKind("status", access)).toBe(true);
    expect(includeTimelineKind("job", access)).toBe(true);
  });

  test("regional viewers without ledger access do not get status history", () => {
    expect(
      includeTimelineKind("status", {
        canViewCompensation: false,
        canViewDocuments: false,
        canViewStatusHistory: false,
      })
    ).toBe(false);
  });

  test("type-specific offboarding tasks stay off timelines without termination access", () => {
    const tasks = [
      {
        id: 1,
        title: "Revoke accounts",
        status: "pending",
        dueDate: "2026-01-01",
        createdAt: new Date("2025-12-01T00:00:00.000Z"),
        offboardingKind: null,
      },
      {
        id: 2,
        title: "Involuntary access freeze",
        status: "pending",
        dueDate: "2026-01-01",
        createdAt: new Date("2025-12-01T00:00:00.000Z"),
        offboardingKind: "involuntary" as const,
      },
    ];
    const hidden = visibleTimelineTaskEvents(tasks, false);
    expect(hidden.map((event) => event.title)).toEqual(["Revoke accounts"]);
    const visible = visibleTimelineTaskEvents(tasks, true);
    expect(visible.map((event) => event.title)).toEqual([
      "Revoke accounts",
      "Involuntary access freeze",
    ]);
    expect(
      visibleTimelineTaskEvents(
        [{ ...tasks[1], title: "Involuntary access freeze" }],
        false
      )
    ).toEqual([]);
    expect(TYPE_SPECIFIC_OFFBOARDING_TITLE).toBe("Offboarding follow-up");
  });

  test("compensation detail is omitted without pay visibility", () => {
    expect(
      compensationTimelineDetail({
        canViewCompensation: false,
        payType: "salary",
        changeReason: "annual",
      })
    ).toBeNull();
    expect(
      compensationTimelineDetail({
        canViewCompensation: true,
        payType: "salary",
        changeReason: "annual",
      })
    ).toBe("salary · annual");
  });
});

describe("inline profile permissions", () => {
  test("coworkers cannot edit another profile", () => {
    expect(canInlineEditProfile({ isSelf: false, canManageUsers: false })).toBe(false);
    expect(
      allowedInlineProfilePatch({ preferredName: "Ada" }, { isSelf: false, canManageUsers: false })
    ).toEqual({});
  });

  test("self and HR can patch allowed fields only", () => {
    expect(
      allowedInlineProfilePatch(
        { preferredName: "Ada", sin: "should-not-copy", payRate: "99", linkedInUrl: "https://x" },
        { isSelf: true, canManageUsers: false }
      )
    ).toEqual({ linkedInUrl: "https://x" });
    expect(
      allowedInlineProfilePatch(
        { workPhone: "555-0100" },
        { isSelf: false, canManageUsers: true }
      )
    ).toEqual({ workPhone: "555-0100" });
  });
});
