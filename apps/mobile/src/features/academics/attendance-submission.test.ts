import { describe, expect, it, vi } from "vitest";
import {
  classifyAttendanceSaveError,
  computeRegisterStatusCounts,
  submitAttendanceAfterDraftSaved,
} from "./attendance-submission";

describe("attendance submission persistence gate", () => {
  it("does not submit when the draft could not be persisted", async () => {
    const saveDraft = vi.fn(async () => null);
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).resolves.toBe(false);
    expect(saveDraft).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });

  it("does not submit when draft persistence throws", async () => {
    const saveDraft = vi.fn(async () => {
      throw new Error("write failed");
    });
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).rejects.toThrow("write failed");
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits after draft persistence succeeds", async () => {
    const saveDraft = vi.fn(async () => "persisted-session");
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).resolves.toBe(true);
    expect(saveDraft).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith("persisted-session");
  });
});

describe("P0-03 attendance error classifier", () => {
  it("never classifies validation, auth, permission, or 409 conflicts as offline-eligible", () => {
    expect(
      classifyAttendanceSaveError({ status: 400, code: "VALIDATION_ERROR", message: "Bad payload" }),
    ).toMatchObject({ kind: "VALIDATION", offlineEligible: false, isConflict: false });

    expect(
      classifyAttendanceSaveError({ status: 401, code: "SESSION_EXPIRED", message: "Expired" }),
    ).toMatchObject({ kind: "AUTH", offlineEligible: false });

    expect(
      classifyAttendanceSaveError({ status: 403, code: "TEACHER_CLASS_FORBIDDEN", message: "Forbidden" }),
    ).toMatchObject({ kind: "AUTH", offlineEligible: false });

    expect(
      classifyAttendanceSaveError({
        status: 409,
        code: "VERSION_CONFLICT",
        message: "Changed",
        details: { serverVersion: 1798460000123, submissionState: "DRAFT" },
      }),
    ).toMatchObject({
      kind: "CONFLICT",
      offlineEligible: false,
      isConflict: true,
      serverVersion: 1798460000123,
      submissionState: "DRAFT",
    });

    expect(
      classifyAttendanceSaveError({ status: 500, code: "INTERNAL_ERROR", message: "DB error" }),
    ).toMatchObject({ kind: "SERVER", offlineEligible: false });
  });

  it("marks transport offline/timeout failures as offline-eligible", () => {
    expect(
      classifyAttendanceSaveError({ status: 0, code: "NETWORK_ERROR", message: "Unable to reach server" }),
    ).toMatchObject({ kind: "OFFLINE_ELIGIBLE", offlineEligible: true });

    expect(
      classifyAttendanceSaveError(Object.assign(new Error("Request aborted"), { name: "AbortError", status: 408 })),
    ).toMatchObject({ kind: "OFFLINE_ELIGIBLE", offlineEligible: true });

    expect(
      classifyAttendanceSaveError({ status: 503, message: "Service unavailable" }),
    ).toMatchObject({ kind: "OFFLINE_ELIGIBLE", offlineEligible: true });
  });
});

describe("P0-05 separated register status counts", () => {
  it("tracks present, absent, late, half-day, approved leave, and unmarked independently", () => {
    expect(
      computeRegisterStatusCounts([
        "PRESENT",
        "PRESENT",
        "ABSENT",
        "LATE",
        "HALF_DAY",
        "APPROVED_LEAVE",
        "NOT_MARKED",
        "NOT_REQUIRED",
      ]),
    ).toEqual({
      totalEligible: 8,
      markedCount: 7,
      unmarkedCount: 1,
      presentCount: 2,
      absentCount: 1,
      lateCount: 1,
      halfDayCount: 1,
      approvedLeaveCount: 1,
      excusedAbsenceCount: 0,
      notRequiredCount: 1,
    });
  });
});
