import { describe, expect, it } from "vitest";
import { buildSubmissionRevision } from "./index";

const defaults = {
  previousRevisionNumber: 1,
  responseText: "Updated answer",
  attachmentAssetIds: [],
  now: new Date("2026-12-01T09:00:00Z"),
  dueAt: new Date("2026-12-02T09:00:00Z"),
  gracePeriodMinutes: 0,
  allowLateSubmission: false,
  allowResubmission: false,
};

describe("assignment submission lifecycle", () => {
  it("rejects repeat submit and draft actions after work was submitted", () => {
    for (const action of ["SUBMIT", "SAVE_DRAFT"] as const) {
      expect(() => buildSubmissionRevision({ ...defaults, action, currentStatus: "SUBMITTED" })).toThrow(/already submitted/);
    }
  });

  it("permits first submit from a new or draft record", () => {
    expect(buildSubmissionRevision({ ...defaults, action: "SUBMIT", currentStatus: "NOT_STARTED" }).nextStatus).toBe("SUBMITTED");
    expect(buildSubmissionRevision({ ...defaults, action: "SUBMIT", currentStatus: "DRAFT" }).nextStatus).toBe("SUBMITTED");
  });

  it("only allows a resubmission after work exists, with returned work allowed by policy", () => {
    expect(() => buildSubmissionRevision({ ...defaults, action: "RESUBMIT", currentStatus: "NOT_STARTED" })).toThrow(/no submitted work/);
    expect(buildSubmissionRevision({ ...defaults, action: "RESUBMIT", currentStatus: "RETURNED" }).nextStatus).toBe("RESUBMITTED");
  });
});
