import {
  BAMBOO_PIPELINE_STAGE_LABELS,
  mapsToStageForLabel,
  timeToFillDays,
  timeToHireDays,
  trueTimeToFillDays,
} from "@/lib/pipeline-stages";

describe("pipeline stages and time-to-hire", () => {
  test("keeps BambooHR spelling including known typos", () => {
    expect(BAMBOO_PIPELINE_STAGE_LABELS).toContain("Talent Acquistion Lead Review");
    expect(BAMBOO_PIPELINE_STAGE_LABELS).toContain("Profile Screen Reject");
    expect(BAMBOO_PIPELINE_STAGE_LABELS).toContain("Out of Salary Range");
  });

  test("maps reject and offer labels onto the existing stage enum", () => {
    expect(mapsToStageForLabel("Talent Acquistion Lead Review")).toBe("new");
    expect(mapsToStageForLabel("Profile Screen Reject")).toBe("rejected");
    expect(mapsToStageForLabel("Out of Salary Range")).toBe("rejected");
    expect(mapsToStageForLabel("Offer Signed")).toBe("offer");
    expect(mapsToStageForLabel("Hired")).toBe("hired");
  });

  test("computes time to hire, fill, and true fill in days", () => {
    expect(
      timeToHireDays({
        appliedAt: "2026-01-01T00:00:00.000Z",
        offerSignedAt: "2026-01-16T00:00:00.000Z",
      })
    ).toBe(15);
    expect(
      timeToFillDays({
        jobOpenedOn: "2026-01-01",
        offerSignedAt: "2026-01-21T00:00:00.000Z",
      })
    ).toBe(20);
    expect(
      trueTimeToFillDays({
        jobOpenedOn: "2026-01-01",
        hireDate: "2026-02-01",
      })
    ).toBe(31);
  });
});
