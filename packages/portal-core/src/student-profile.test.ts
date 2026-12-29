import { describe, it, expect } from "vitest";
import {
  canRequestStudentCorrection,
  studentCorrection,
  type StudentProfileRecord,
} from "./student-profile";

const current = { id: "year", name: "2026", isCurrent: true, isArchived: false, isLocked: false };
const profile: StudentProfileRecord = {
  studentId: "student-1",
  name: "Asha",
  email: null,
  rollNumber: "07",
  bloodGroup: null,
  className: "8",
  sectionName: "A",
  studentStatus: "ACTIVE",
  enrollmentStatus: "ACTIVE",
  isArchivedSession: false,
  academicSessionId: current.id,
  availableSessions: [current],
};

describe("Student record corrections", () => {
  it("sends only the selected change for review and preserves the stored value", () => {
    expect(studentCorrection(profile, "rollNumber", " 09 ", " Updated list ").payload).toEqual({
      type: "profile_correction",
      entityType: "STUDENT",
      entityId: profile.studentId,
      currentValues: { rollNumber: "07" },
      requestedValues: { rollNumber: "09" },
      reason: "Updated list",
    });
    expect(
      studentCorrection(profile, "email", "student@example.org", "New email").payload
        ?.currentValues,
    ).toEqual({ email: null });
  });

  it.each([
    { studentStatus: "INACTIVE" },
    { enrollmentStatus: null },
    { academicSessionId: null },
    { isArchivedSession: true },
    { availableSessions: [{ ...current, isCurrent: false }] },
    { availableSessions: [{ ...current, isLocked: true }] },
    { availableSessions: [{ ...current, isArchived: true }] },
  ])("keeps unavailable records read only %o", (changes) => {
    const record = { ...profile, ...changes };
    expect(canRequestStudentCorrection(record)).toBe(false);
    expect(studentCorrection(record, "name", "Aasha", "Spelling").payload).toBeUndefined();
  });

  it("rejects blank, unchanged, invalid or oversized submissions", () => {
    for (const [value, reason] of [
      [" ", "Update"],
      [" Asha ", "Update"],
      ["Aasha", " "],
      ["A".repeat(201), "Update"],
      ["Aasha", "X".repeat(501)],
    ] as const) {
      expect(studentCorrection(profile, "name", value, reason).error).toBeTruthy();
    }
    expect(studentCorrection(profile, "email", "bad", "Update").error).toBeTruthy();
  });
});
