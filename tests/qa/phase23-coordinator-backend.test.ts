// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { defaultRoleTemplates } from "../../packages/permissions/src/registry/role-registry";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111",
  actorId: "user-coord-1",
  membershipId: "mem-coord-1",
  permissions: new Set<string>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/communication/outbox-writer", () => ({ enqueueCommunicationOutboxEventInTx: vi.fn() }));
vi.mock("@/server/examinations/examinations-auth", () => {
  class ExaminationsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    ExaminationsServiceError,
    assertExaminationBranchAuthorized: vi.fn(),
    assertExaminationStudentScope: vi.fn(),
    assertTeacherAssignedToExamSubject: vi.fn(),
    getVerifiedGuardianAcademicStudentIds: vi.fn(async () => []),
    invalidateExaminationCaches: vi.fn(),
    recordExaminationAudit: vi.fn(),
    requireUnlockedExaminationSession: vi.fn(),
    runExaminationsTransaction: async (
      perm: string | string[],
      op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>,
    ) => {
      const required = Array.isArray(perm) ? perm : [perm];
      if (!required.some((p) => state.permissions.has(p))) {
        throw new ExaminationsServiceError(`Missing permission: ${required.join(" | ")}`, 403, "FORBIDDEN");
      }
      const empty = {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
      };
      const tx = {
        marksSubmission: empty,
        marksCorrectionRequest: empty,
        recheckingApplication: empty,
        resultVersion: empty,
        resultPublication: empty,
        examination: empty,
      };
      return op(tx, {
        schoolId: state.schoolId,
        actorId: state.actorId,
        actorMembershipId: state.membershipId,
        permissions: state.permissions,
        hasSchoolWideAccess: true,
        authorizedBranchIds: [state.branchId],
      });
    },
  };
});

import { approveResultVersion } from "@/server/examinations/marks-results.service";
import { listMarksSubmissionsAndCorrections } from "@/server/examinations/examinations-queries.service";

describe("Phase 23 Academic Coordinator Role Boundaries & Exam Review Controls", () => {
  beforeEach(() => {
    const coordRole = defaultRoleTemplates.find((r) => r.key === "ACADEMIC_COORDINATOR")!;
    state.permissions = new Set(coordRole.permissions.map((g) => g.permissionKey));
  });

  it("verifies ACADEMIC_COORDINATOR default RBAC boundaries in role-registry", () => {
    // Academic operations & approvals granted to Coordinator
    expect(state.permissions.has("academics.view")).toBe(true);
    expect(state.permissions.has("timetable.publish")).toBe(true);
    expect(state.permissions.has("timetable.manage_substitutions")).toBe(true);
    expect(state.permissions.has("school.lms.lesson_plans.approve")).toBe(true);
    expect(state.permissions.has("leave.approve")).toBe(true);
    expect(state.permissions.has("attendance.reports")).toBe(true);
    expect(state.permissions.has("school.exams.results.review")).toBe(true);

    // Executive / Finance / Publishing boundaries withheld from Coordinator
    expect(state.permissions.has("results.approve")).toBe(false);
    expect(state.permissions.has("school.exams.results.approve")).toBe(false);
    expect(state.permissions.has("results.publish")).toBe(false);
    expect(state.permissions.has("school.exams.results.publish")).toBe(false);
    expect(state.permissions.has("school.finance.expenses.approve")).toBe(false);
    expect(state.permissions.has("school.update")).toBe(false);
  });

  it("permits coordinator to inspect marks review queue via school.exams.results.review while blocking Principal result approval", async () => {
    const reviewQueue = await listMarksSubmissionsAndCorrections();
    expect(reviewQueue).toMatchObject({
      submissions: [],
      corrections: [],
      resultVersions: [],
    });

    await expect(
      approveResultVersion(randomUUID(), {
        stepRole: "ACADEMIC_COORDINATOR",
        decision: "APPROVED",
      }),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
