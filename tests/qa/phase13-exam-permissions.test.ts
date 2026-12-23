import { describe, expect, it } from "vitest";
import { getPermissionDefinition } from "../../packages/permissions/src/registry/permission-registry";
import { examControllerRecordPermissions, isExamActionAllowedOffline } from "../../packages/examinations/src/controller-phase13";

describe("Phase 13 Examination Controller Permission & Security Matrix", () => {
  it("registers controller record permissions against the examinations feature gate", () => {
    for (const permission of new Set(Object.values(examControllerRecordPermissions))) {
      const def = getPermissionDefinition(permission);
      expect(def, permission).toBeDefined();
      expect(def?.contexts).toContain("SCHOOL");
    }
  });

  it("blocks confidential/locking/publishing actions offline while permitting field drafts", () => {
    expect(isExamActionAllowedOffline("EXAM_ATTENDANCE_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("EXAM_MARKS_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("MARKS_ENTRY_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("EXAM_INCIDENT_DRAFT")).toBe(true);

    expect(isExamActionAllowedOffline("QUESTION_PAPER_APPROVE")).toBe(false);
    expect(isExamActionAllowedOffline("MARKS_LOCK")).toBe(false);
    expect(isExamActionAllowedOffline("RESULT_APPROVE")).toBe(false);
    expect(isExamActionAllowedOffline("RESULT_PUBLISH")).toBe(false);
  });
});
