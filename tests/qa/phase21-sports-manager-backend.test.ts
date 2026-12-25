// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111",
  actorId: "user-sports-1",
  membershipId: "mem-sports-1",
  permissions: new Set(["students.view", "students.issue_certificate", "students.approve_certificate"]),
  certs: new Map<string, Record<string, unknown>>(),
  storageRoot: "",
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/students", async () => await import("../../packages/students/src/index"));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/database/numbering", () => ({ nextTenantNumber: vi.fn(async () => "CERT-2026-0001") }));
vi.mock("../../packages/database/src/numbering/number-series", () => ({
  nextTenantNumber: vi.fn(async () => "CERT-2026-0001"),
}));
vi.mock("@/server/students/student-auth", () => {
  class StudentServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    StudentServiceError,
    assertBranchAuthorized: vi.fn(),
    getAllowedBranchFilterList: () => [state.branchId],
    invalidateStudentWorkspaceCaches: vi.fn(),
    runStudentTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!state.permissions.has(perm)) {
        throw new StudentServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      const tx = {
        $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...vals: unknown[]) => {
          const sql = strings.join("?");
          if (sql.includes(`FROM "student_certificates"`)) {
            const certId = String(vals[0]);
            const row = state.certs.get(certId);
            return row ? [row] : [];
          }
          if (sql.includes(`FROM "students"`)) {
            return [{ id: String(vals[0]), school_id: state.schoolId, current_branch_id: state.branchId }];
          }
          return [];
        }),
        $executeRaw: vi.fn(async (strings: TemplateStringsArray, ...vals: unknown[]) => {
          const sql = strings.join("?");
          if (sql.includes(`UPDATE "student_certificates"`) && sql.includes(`APPROVED`)) {
            const certId = String(vals[1]);
            const prev = state.certs.get(certId)!;
            state.certs.set(certId, { ...prev, status: "APPROVED" });
          } else if (sql.includes(`UPDATE "student_certificates"`) && sql.includes(`ISSUED`)) {
            const certId = String(vals[3] ?? vals[vals.length - 2]);
            const prev = state.certs.get(certId);
            if (prev) state.certs.set(certId, { ...prev, status: "ISSUED" });
          }
          return 1;
        }),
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

vi.mock("@/server/students/student-core.service", () => ({
  loadAuthorizedStudentRowInTx: vi.fn(async (_tx: unknown, _scope: unknown, studentId: string) => ({
    id: studentId,
    school_id: state.schoolId,
    current_branch_id: state.branchId,
  })),
}));

import { transitionStudentCertificate } from "@/server/students/student-docs-cards-certs.service";
import { validateTimetableVersion } from "../../packages/academics/src/timetable/conflicts";

describe("Phase 21 Sports Achievement Certificate Approval & Sports Facility Validation", () => {
  beforeAll(() => {
    state.storageRoot = mkdtempSync(join(tmpdir(), "arclivo-p21-sports-"));
    process.env.STORAGE_ROOT = state.storageRoot;
  });

  afterAll(() => {
    delete process.env.STORAGE_ROOT;
    if (state.storageRoot) rmSync(state.storageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    state.certs.clear();
  });

  it("enforces APPROVAL_REQUIRED before issuing SPORTS_ACHIEVEMENT certificates", async () => {
    const certId = randomUUID();
    const studentId = randomUUID();
    state.certs.set(certId, {
      id: certId,
      student_id: studentId,
      certificate_type: "SPORTS_ACHIEVEMENT",
      certificate_number: "DRAFT-SPR-001",
      status: "DRAFT",
      signatory_name: "Principal",
      signatory_title: "Principal",
      issued_snapshot: {
        schoolName: "Sunrise Public School",
        schoolCode: "SPS-001",
        branchName: "Main Campus",
        certificateType: "SPORTS_ACHIEVEMENT",
        certificateNumber: "DRAFT-SPR-001",
        studentName: "Rohan Mehta",
        admissionNumber: "ADM-101",
        dateOfBirth: "2011-05-12",
        academicSessionName: "2026-27",
        className: "Grade 9",
        sectionName: "B",
        guardianPrimaryName: "Suresh Mehta",
        admissionDate: "2022-04-01",
        bodyText: "For winning 1st place in Inter-School 400m Athletics.",
        signatoryName: "Principal",
        signatoryTitle: "Principal",
        remarks: null,
        issuedAt: "2026-12-25",
      },
    });

    // Cannot ISSUE straight from DRAFT
    await expect(transitionStudentCertificate(certId, { action: "ISSUE" })).rejects.toMatchObject({
      status: 409,
      code: "APPROVAL_REQUIRED",
    });

    // Approving transitions DRAFT -> APPROVED
    const approved = await transitionStudentCertificate(certId, { action: "APPROVE" });
    expect(approved.status).toBe("APPROVED");

    // Issuing after APPROVED generates private PDF & sets ISSUED
    const issued = await transitionStudentCertificate(certId, { action: "ISSUE" });
    expect(issued.status).toBe("ISSUED");
  });

  it("detects ROOM_OVERLAP and ROOM_CAPACITY_EXCEEDED for SPORTS_FACILITY bookings", () => {
    const report = validateTimetableVersion({
      entries: [
        {
          id: "sp-1",
          branchId: state.branchId,
          shiftId: "sh-1",
          periodTemplateId: "tpl-1",
          periodSlotId: "slot-1",
          weekday: 3,
          startTime: "10:00",
          endTime: "10:45",
          startMinute: 600,
          endMinute: 645,
          academicClassId: "c-9",
          sectionId: "s-9a",
          subjectId: "sub-pe",
          primaryTeacherEmployeeId: "coach-1",
          coTeacherEmployeeIds: [],
          classroomId: "fac-sports-1",
          roomPolicy: "SHARED_POOL",
          activityType: "SPORTS",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
          studentCount: 60,
        },
        {
          id: "sp-2",
          branchId: state.branchId,
          shiftId: "sh-1",
          periodTemplateId: "tpl-1",
          periodSlotId: "slot-1",
          weekday: 3,
          startTime: "10:00",
          endTime: "10:45",
          startMinute: 600,
          endMinute: 645,
          academicClassId: "c-8",
          sectionId: "s-8a",
          subjectId: "sub-pe",
          primaryTeacherEmployeeId: "coach-2",
          coTeacherEmployeeIds: [],
          classroomId: "fac-sports-1",
          roomPolicy: "SHARED_POOL",
          activityType: "SPORTS",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
          studentCount: 30,
        },
      ],
      slots: [
        {
          periodSlotId: "slot-1",
          periodTemplateId: "tpl-1",
          shiftId: "sh-1",
          branchId: state.branchId,
          weekday: 3,
          periodOrder: 3,
          code: "P3",
          label: "Sports",
          startTime: "10:00",
          endTime: "10:45",
          startMinute: 600,
          endMinute: 645,
          slotType: "SPORTS",
          isSchedulableTeaching: true,
        },
      ],
      rooms: [
        {
          id: "fac-sports-1",
          branchId: state.branchId,
          code: "GND-1",
          name: "Athletics Ground",
          capacity: 40,
          roomType: "SPORTS_FACILITY",
          isShared: true,
          isActive: true,
        },
      ],
      teachers: [
        {
          employeeId: "coach-1",
          displayName: "Coach Vikram",
          qualifiedSubjectIds: ["sub-pe"],
          eligibleGradeIds: ["g-8", "g-9"],
          contractualMaxWeeklyPeriods: 30,
          preferredMaxWeeklyPeriods: 24,
          maxDailyPeriods: 6,
          maxConsecutivePeriods: 3,
          minBranchTravelMinutes: 30,
          isActive: true,
        },
        {
          employeeId: "coach-2",
          displayName: "Coach Suman",
          qualifiedSubjectIds: ["sub-pe"],
          eligibleGradeIds: ["g-8", "g-9"],
          contractualMaxWeeklyPeriods: 30,
          preferredMaxWeeklyPeriods: 24,
          maxDailyPeriods: 6,
          maxConsecutivePeriods: 3,
          minBranchTravelMinutes: 30,
          isActive: true,
        },
      ],
      availabilities: [],
      requirements: [],
      enforceCompleteness: false,
    });

    expect(report.conflicts.some((c) => c.category === "ROOM_OVERLAP")).toBe(true);
    expect(report.conflicts.some((c) => c.category === "ROOM_CAPACITY_EXCEEDED")).toBe(true);
  });
});
