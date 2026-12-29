import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  actor: {
    userId: "user-t1",
    schoolId: "sch-1",
    membershipId: "mem-t1",
  },
  workspace: {
    status: "READY",
    context: {
      roleKeys: ["TEACHER", "CLASS_TEACHER"],
      branchScopeMode: "SINGLE_BRANCH",
      branchId: "br-1",
      hasSchoolWideAccess: false,
      authorizedBranchIds: ["br-1"],
      academicSessionId: "as-1",
      timezone: "Asia/Kolkata",
    },
    branding: { schoolName: "Sunrise Public School" },
    currentBranch: { id: "br-1", name: "Main Branch" },
    currentSession: {
      id: "as-1",
      name: "2026-2027",
      status: "ACTIVE",
      isCurrent: true,
      isLocked: false,
      isArchived: false,
    },
    availableSessions: [
      { id: "as-1", name: "2026-2027", status: "ACTIVE", isCurrent: true, isLocked: false, isArchived: false },
    ],
    authorizedBranches: [{ id: "br-1", name: "Main Branch", code: "MAIN" }],
    canSwitchBranch: false,
  },
  tx: {} as Record<string, unknown>,
}));

vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: async (
    _client: unknown,
    _meta: unknown,
    cb: (tx: Record<string, unknown>) => Promise<unknown>,
  ) => cb(state.tx),
}));
vi.mock("../../packages/database/src/tenant", () => ({
  withTenantTransaction: async (
    _client: unknown,
    _meta: unknown,
    cb: (tx: Record<string, unknown>) => Promise<unknown>,
  ) => cb(state.tx),
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => state.actor,
}));
const { permMockFactory } = vi.hoisted(() => ({
  permMockFactory: () => ({
    getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({
      roleKeys: ["TEACHER", "CLASS_TEACHER"],
      grants: [
        { permissionKey: "attendance.view", scopes: ["ASSIGNED"] },
        { permissionKey: "attendance.mark", scopes: ["ASSIGNED"] },
        { permissionKey: "attendance.submit", scopes: ["ASSIGNED"] },
        { permissionKey: "leave.approve", scopes: ["CLASS"] },
      ],
      scopedGrants: [],
      denies: [],
      enabledFeatures: ["attendance", "academics"],
    }),
    authorizeSchoolPermissionInTransaction: async () => ({ allowed: false }),
  }),
}));

vi.mock("@arclivo/permissions/server", permMockFactory);
vi.mock("../../packages/permissions/src/server/index", permMockFactory);
vi.mock("../../packages/permissions/src/server/authorization.service", permMockFactory);
vi.mock("@/server/workspace/workspace.service", () => ({
  WorkspaceError: class WorkspaceError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
    ) {
      super(message);
    }
  },
  resolveSchoolWorkspaceContext: async () => state.workspace,
}));
vi.mock("@/server/academics/teacher-scope", () => ({
  getTeacherAssignedScopeInTx: async () => ({
    employeeId: "emp-1",
    classKeys: [
      {
        academicClassId: "ac-1",
        className: "Grade 8",
        sectionId: "sec-1",
        sectionName: "A",
        branchId: "br-1",
        academicSessionId: "as-1",
        isClassTeacher: true,
        subjectIds: ["sub-1"],
      },
    ],
    homeroomScopes: [
      {
        academicClassId: "ac-1",
        className: "Grade 8",
        sectionId: "sec-1",
        sectionName: "A",
        branchId: "br-1",
        academicSessionId: "as-1",
      },
    ],
  }),
}));
vi.mock("@/server/attendance/attendance-auth", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/server/attendance/attendance-auth");
  return {
    ...actual,
    resolveEffectiveAttendancePolicyInTx: async () => ({
      id: "pol-1",
      name: "Standard Policy",
      recordingMethod: "DAILY_ONLY",
      presentWeightForLateHundredths: 100,
      halfDayWeightHundredths: 50,
      countApprovedLeaveAsPresent: true,
      countExcusedAsPresent: true,
    }),
  };
});

import {
  getTeacherAttendanceHistory,
  getTeacherClassTeacherOverview,
  saveClassTeacherReportCardRemark,
} from "@/server/workspace/teacher-portal.service";

const CLS_ID = "00000000-0000-4000-8000-000000000301";
const SEC_ID = "00000000-0000-4000-8000-000000000302";
const STU_1 = "00000000-0000-4000-8000-000000000401";
const EX_1 = "00000000-0000-4000-8000-000000000501";
const EX_OTHER = "00000000-0000-4000-8000-000000000502";

describe("Phase 3 Teacher Portal History & Class Teacher Services", () => {
  let savedRemarks: Array<Record<string, unknown>>;

  beforeEach(() => {
    savedRemarks = [
      {
        id: "rm-1",
        schoolId: "sch-1",
        studentId: STU_1,
        examinationId: EX_1,
        subjectId: null,
        remarkRole: "CLASS_TEACHER",
        remarkText: "Excellent discipline and lab participation",
        status: "DRAFT",
        authoredByEmpId: "emp-1",
        updatedAt: new Date("2026-12-28T09:00:00.000Z"),
      },
    ];

    state.tx = {
      employeeAccountLink: {
        findFirst: async () => ({
          employeeId: "emp-1",
          employee: {
            id: "emp-1",
            displayName: "Kavita Rao",
            employeeCode: "EMP-1",
            primaryBranchId: "br-1",
          },
        }),
      },
      classSection: {
        findMany: async () => [
          {
            id: SEC_ID,
            academicClassId: CLS_ID,
            name: "A",
            branchId: "br-1",
            academicSessionId: "as-1",
            academicClass: { id: CLS_ID, name: "Grade 8", branchId: "br-1", academicSessionId: "as-1" },
          },
        ],
      },
      classTeacherAssignment: { findMany: async () => [] },
      teacherAcademicAssignment: {
        findMany: async () => [
          {
            id: "ta-1",
            academicClassId: CLS_ID,
            sectionId: SEC_ID,
            subjectId: "sub-1",
            branchId: "br-1",
            academicSessionId: "as-1",
            isClassTeacher: true,
            academicClass: { id: CLS_ID, name: "Grade 8", code: "G8", branchId: "br-1", academicSessionId: "as-1" },
            section: { id: SEC_ID, name: "A", code: "A" },
            subject: { id: "sub-1", name: "Math", code: "M" },
          },
        ],
      },
      academicSession: {
        findMany: async () => [{ id: "as-1", name: "2026-2027", status: "ACTIVE", isCurrent: true }],
      },
      branch: {
        findMany: async () => [{ id: "br-1", name: "Main Branch", code: "MAIN" }],
      },
      school: {
        findFirst: async () => ({ timezone: "Asia/Kolkata", defaultTimezone: "Asia/Kolkata", name: "Sunrise Public School" }),
        findFirstOrThrow: async () => ({ timezone: "Asia/Kolkata", defaultTimezone: "Asia/Kolkata", name: "Sunrise Public School" }),
      },
      studentAttendanceSession: {
        count: async () => 1,
        findMany: async () => [
          {
            id: "att-sess-1",
            branchId: "br-1",
            academicSessionId: "as-1",
            attendanceDate: new Date("2026-12-28T00:00:00.000Z"),
            recordingMode: "DAILY",
            submissionState: "DRAFT",
            academicClassId: CLS_ID,
            sectionId: SEC_ID,
            totalEligible: 2,
            markedCount: 2,
            submittedAt: null,
            finalizedAt: null,
            academicClass: { id: CLS_ID, name: "Grade 8" },
            section: { id: SEC_ID, name: "A" },
          },
        ],
      },
      attendanceCorrectionRequest: {
        findMany: async () => [],
      },
      studentEnrollment: {
        count: async () => 1,
        findFirst: async () => ({ id: "enr-1", academicSessionId: "as-1" }),
        findMany: async () => [
          {
            id: "enr-1",
            studentId: STU_1,
            branchId: "br-1",
            academicSessionId: "as-1",
            className: "Grade 8",
            sectionName: "A",
            rollNumber: "1",
            student: { id: STU_1, preferredDisplayName: "Aarav Sharma", admissionNumber: "SPS-01" },
          },
        ],
      },
      studentDailyAttendance: {
        findMany: async () => [
          { sessionId: "att-sess-1", status: "PRESENT" },
          { sessionId: "att-sess-1", status: "LATE" },
        ],
      },
      leaveApplication: {
        findMany: async () => [],
      },
      examination: {
        findMany: async () => [
          { id: EX_1, name: "Term 2", status: "ACTIVE", startDate: new Date("2026-12-20T00:00:00.000Z") },
        ],
        findFirst: async (args: { where: { id: string } }) =>
          args.where.id === EX_1 ? { id: EX_1, academicSessionId: "as-1" } : null,
      },
      studentAssessmentRemark: {
        findMany: async () => savedRemarks,
        findFirst: async (args: { where: { examinationId: string; studentId: string } }) =>
          savedRemarks.find(
            (r) => r.examinationId === args.where.examinationId && r.studentId === args.where.studentId,
          ) ?? null,
        update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = savedRemarks.findIndex((r) => r.id === args.where.id);
          savedRemarks[idx] = { ...savedRemarks[idx], ...args.data };
          return savedRemarks[idx];
        },
        create: async (args: { data: Record<string, unknown> }) => {
          const created = { id: "rm-new", ...args.data };
          savedRemarks.push(created);
          return created;
        },
      },
      promotionRecommendation: { findMany: async () => [] },
    };
  });

  it("rejects invalid or reversed attendance history dates and paginates results", async () => {
    await expect(
      getTeacherAttendanceHistory({ fromDate: "2026-12-30", toDate: "2026-12-01" }),
    ).rejects.toMatchObject({ status: 400, code: "REVERSED_DATE_RANGE" });

    await expect(
      getTeacherAttendanceHistory({ fromDate: "2026-02-30" }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_DATE_RANGE" });

    const hist = await getTeacherAttendanceHistory({
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      page: 1,
      pageSize: 10,
    });
    expect(hist.sessions).toHaveLength(1);
    expect(hist.pagination).toEqual({
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasMore: false,
    });
  });

  it("returns homeroom breakdown + saved remarks and validates examination scope when saving remarks", async () => {
    const overview = await getTeacherClassTeacherOverview();
    expect(overview.totalStudentsCount).toBe(1);
    expect(overview.homeroomSections[0]?.todaySession?.breakdown).toMatchObject({
      presentCount: 1,
      lateCount: 1,
    });
    expect(overview.remarks).toHaveLength(1);
    expect(overview.remarks[0]?.examinationId).toBe(EX_1);

    await expect(
      saveClassTeacherReportCardRemark({
        studentId: STU_1,
        examinationId: EX_OTHER,
        remarkText: "Invalid exam test",
        publishImmediately: false,
      }),
    ).rejects.toMatchObject({ status: 404, code: "EXAMINATION_NOT_FOUND" });

    const updated = await saveClassTeacherReportCardRemark({
      studentId: STU_1,
      examinationId: EX_1,
      remarkText: "Consistently attentive in mathematics labs",
      publishImmediately: true,
    });
    expect(updated.status).toBe("APPROVED");
  });
});
