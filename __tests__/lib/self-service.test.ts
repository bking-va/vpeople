import {
  allowedInlineProfilePatch,
  canInlineEditProfile,
} from "@/lib/inline-profile";
import {
  PROFILE_CHANGE_GROUPS,
  SENSITIVE_SELF_SERVICE_KEYS,
  applyEmployeePatchFromPayload,
  canReviewProfileChange,
  canSeeProfileChangePayload,
  canSubmitProfileChange,
  profileChangeFieldDiffs,
  profileChangeReviewSummary,
  profileChangeTimelineDetail,
  profileChangeVisibleOnTimeline,
  sanitizeProfileChangePayload,
  stripSensitiveSelfServiceKeys,
} from "@/lib/self-service";

describe("self-service permissions", () => {
  test("only the employee can submit a change request for themselves", () => {
    expect(canSubmitProfileChange({ isSelf: true, canManageUsers: false })).toBe(
      true
    );
    expect(
      canSubmitProfileChange({ isSelf: false, canManageUsers: false })
    ).toBe(false);
    expect(
      canSubmitProfileChange({ isSelf: false, canManageUsers: true })
    ).toBe(false);
    expect(
      canSubmitProfileChange({ isSelf: false, accessLevel: "manager" })
    ).toBe(false);
  });

  test("only self and People Ops see pending profile-change payloads on the timeline", () => {
    expect(
      canSeeProfileChangePayload({ isSelf: true, canReview: false })
    ).toBe(true);
    expect(
      canSeeProfileChangePayload({ isSelf: false, canReview: true })
    ).toBe(true);
    expect(
      canSeeProfileChangePayload({ isSelf: false, canReview: false })
    ).toBe(false);

    expect(
      profileChangeVisibleOnTimeline({
        status: "pending",
        canSeePayload: false,
      })
    ).toBe(false);
    expect(
      profileChangeVisibleOnTimeline({
        status: "rejected",
        canSeePayload: false,
      })
    ).toBe(false);
    expect(
      profileChangeVisibleOnTimeline({
        status: "approved",
        canSeePayload: false,
      })
    ).toBe(true);
    expect(
      profileChangeVisibleOnTimeline({
        status: "pending",
        canSeePayload: true,
      })
    ).toBe(true);

    const redacted = profileChangeTimelineDetail({
      group: "address",
      status: "approved",
      payload: {
        addressStreet1: "12 Secret Ave",
        addressCity: "Saskatoon",
      },
      includePayload: false,
    });
    expect(redacted).toBe("approved · address");
    expect(redacted).not.toContain("Secret");
    expect(redacted).not.toContain("Saskatoon");

    const managerCanReview = canReviewProfileChange({
      accessLevel: "manager",
      canManageUsers: false,
    });
    const regionalCanReview = canReviewProfileChange({
      accessLevel: "regional_view",
      canManageUsers: false,
    });
    expect(managerCanReview).toBe(false);
    expect(regionalCanReview).toBe(false);
    expect(
      canSeeProfileChangePayload({
        isSelf: false,
        canReview: managerCanReview,
      })
    ).toBe(false);
    expect(
      canSeeProfileChangePayload({
        isSelf: false,
        canReview: regionalCanReview,
      })
    ).toBe(false);
  });

  test("People Ops can review; regional_view and managers cannot", () => {
    expect(
      canReviewProfileChange({ accessLevel: "full_admin", canManageUsers: false })
    ).toBe(true);
    expect(
      canReviewProfileChange({ accessLevel: "employee", canManageUsers: true })
    ).toBe(true);
    expect(
      canReviewProfileChange({
        accessLevel: "regional_view",
        canManageUsers: false,
      })
    ).toBe(false);
    expect(
      canReviewProfileChange({ accessLevel: "manager", canManageUsers: false })
    ).toBe(false);
    expect(
      canReviewProfileChange({ accessLevel: "employee", canManageUsers: false })
    ).toBe(false);
  });

  test("self cannot immediately patch personal info that must go through People Ops", () => {
    expect(canInlineEditProfile({ isSelf: true, canManageUsers: false })).toBe(
      true
    );
    expect(
      allowedInlineProfilePatch(
        { preferredName: "Ada", workPhone: "555-0100", sin: "111" },
        { isSelf: true, canManageUsers: false }
      )
    ).toEqual({});
    expect(
      allowedInlineProfilePatch(
        { firstName: "Ada", lastName: "Lovelace" },
        { isSelf: true, canManageUsers: false }
      )
    ).toEqual({});
  });

  test("People Ops can still immediately patch allowed profile fields", () => {
    expect(
      allowedInlineProfilePatch(
        { preferredName: "Ada", sin: "should-not-copy", payRate: "99" },
        { isSelf: false, canManageUsers: true }
      )
    ).toEqual({ preferredName: "Ada" });
  });
});

describe("self-service payload sanitization", () => {
  test("keeps only the requested group and drops unknown fields", () => {
    expect(
      sanitizeProfileChangePayload("preferred_name", {
        preferredName: "Ada",
        firstName: "Legal",
        jobTitle: "CEO",
      })
    ).toEqual({ preferredName: "Ada" });
    expect(
      sanitizeProfileChangePayload("pronouns", { pronouns: "they/them" })
    ).toEqual({ pronouns: "they/them" });
  });

  test("never copies SIN, SSN, bank, compensation, or date of birth", () => {
    const dirty = {
      preferredName: "Ada",
      sin: "123-456-789",
      ssn: "000-00-0000",
      bankAccount: "999",
      bankRouting: "021000021",
      payRate: "100000",
      salary: "100000",
      compensation: { bonus: 1 },
      birthDate: "1990-01-01",
      dateOfBirth: "1990-01-01",
      dob: "1990-01-01",
    };
    expect(sanitizeProfileChangePayload("preferred_name", dirty)).toEqual({
      preferredName: "Ada",
    });
    for (const key of SENSITIVE_SELF_SERVICE_KEYS) {
      expect(sanitizeProfileChangePayload("preferred_name", dirty)).not.toHaveProperty(
        key
      );
    }
  });

  test("strips sensitive keys from nested emergency-contact payloads", () => {
    const payload = sanitizeProfileChangePayload("emergency_contacts", {
      contacts: [
        {
          name: "Grace",
          relationship: "Partner",
          phone: "555-0100",
          sin: "leak",
          birthDate: "1980-01-01",
        },
      ],
      ssn: "nope",
    });
    expect(payload).toEqual({
      contacts: [
        {
          name: "Grace",
          relationship: "Partner",
          phone: "555-0100",
        },
      ],
    });
    expect(JSON.stringify(payload)).not.toMatch(/sin|ssn|birthDate|bank|payRate/i);
  });

  test("rejects groups outside the self-service set", () => {
    expect(sanitizeProfileChangePayload("compensation", { payRate: "1" })).toEqual(
      {}
    );
    expect(sanitizeProfileChangePayload("legal_name", { firstName: "Ada" })).toEqual(
      {}
    );
    expect(PROFILE_CHANGE_GROUPS).toEqual([
      "preferred_name",
      "pronouns",
      "phone",
      "address",
      "emergency_contacts",
    ]);
  });

  test("stripSensitiveSelfServiceKeys drops blocked keys at any depth", () => {
    expect(
      stripSensitiveSelfServiceKeys({
        ok: true,
        nested: { ssn: "x", keep: "yes", birthDate: "no" },
      })
    ).toEqual({ ok: true, nested: { keep: "yes" } });
  });
});

describe("applying and displaying change requests", () => {
  test("applyEmployeePatchFromPayload only writes allowed employee columns", () => {
    expect(
      applyEmployeePatchFromPayload("preferred_name", {
        preferredName: "Ada",
        sin: "x",
        firstName: "Nope",
      })
    ).toEqual({ preferredName: "Ada" });
    expect(
      applyEmployeePatchFromPayload("address", {
        addressStreet1: "1 Main",
        addressCity: "Saskatoon",
        addressProvince: "SK",
        addressPostalCode: "S7K 1J5",
        addressCountry: "Canada",
        birthDate: "1990-01-01",
      })
    ).toEqual({
      addressStreet1: "1 Main",
      addressCity: "Saskatoon",
      addressProvince: "SK",
      addressPostalCode: "S7K 1J5",
      addressCountry: "Canada",
    });
    expect(applyEmployeePatchFromPayload("emergency_contacts", { contacts: [] })).toEqual(
      {}
    );
  });

  test("review diffs show proposed vs current values without sensitive fields", () => {
    const diffs = profileChangeFieldDiffs({
      group: "address",
      payload: {
        addressStreet1: "12 New Ave",
        addressCity: "Saskatoon",
        sin: "111",
      },
      previousValues: {
        addressStreet1: "1 Old St",
        addressCity: "Regina",
      },
    });
    expect(diffs).toEqual(
      expect.arrayContaining([
        { label: "Street", from: "1 Old St", to: "12 New Ave" },
        { label: "City", from: "Regina", to: "Saskatoon" },
      ])
    );
    const summary = profileChangeReviewSummary({
      group: "emergency_contacts",
      payload: {
        contacts: [{ name: "Grace", relationship: "Partner", phone: "555-0100", sin: "x" }],
      },
      previousValues: { contacts: [] },
    });
    expect(summary).toContain("Grace");
    expect(summary).toContain("555-0100");
    expect(summary).toContain("(none)");
    expect(summary.toLowerCase()).not.toContain("sin");

    const emailOnly = profileChangeFieldDiffs({
      group: "emergency_contacts",
      payload: {
        contacts: [
          {
            name: "Grace",
            relationship: "Partner",
            phone: "555-0100",
            alternatePhone: "555-0199",
            email: "new@vendasta.com",
            isPrimary: false,
          },
        ],
      },
      previousValues: {
        contacts: [
          {
            name: "Grace",
            relationship: "Partner",
            phone: "555-0100",
            email: "old@vendasta.com",
            isPrimary: true,
          },
        ],
      },
    });
    expect(emailOnly[0]?.from).toContain("old@vendasta.com");
    expect(emailOnly[0]?.from).toContain("Primary");
    expect(emailOnly[0]?.to).toContain("new@vendasta.com");
    expect(emailOnly[0]?.to).toContain("555-0199");
    expect(emailOnly[0]?.to).toContain("Not primary");
  });

  test("timeline detail never prints sensitive fields", () => {
    const detail = profileChangeTimelineDetail({
      group: "preferred_name",
      status: "approved",
      payload: { preferredName: "Ada", sin: "111", birthDate: "1990-01-01" },
    });
    expect(detail).toContain("preferred name");
    expect(detail).toContain("Ada");
    expect(detail.toLowerCase()).not.toContain("sin");
    expect(detail).not.toContain("111");
    expect(detail).not.toContain("1990");
  });
});
