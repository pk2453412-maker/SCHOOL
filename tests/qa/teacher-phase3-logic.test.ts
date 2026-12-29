import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@arclivo/database/client", () => import("../phase20/db-mock"));
vi.mock("../../packages/database/src/client", () => import("../phase20/db-mock"));
vi.mock("@arclivo/database/tenant", () => import("../phase20/db-mock"));
vi.mock("../../packages/database/src/tenant", () => import("../phase20/db-mock"));
vi.mock("@arclivo/database/audit", () => import("../phase20/db-mock"));
vi.mock("../../packages/database/src/audit", () => import("../phase20/db-mock"));
vi.mock("@arclivo/database/features", () => import("../phase20/db-mock"));
vi.mock("../../packages/database/src/features", () => import("../phase20/db-mock"));
vi.mock("@arclivo/database/numbering", () => import("../phase20/db-mock"));
vi.mock("../../packages/database/src/numbering", () => import("../phase20/db-mock"));
vi.mock("@arclivo/permissions/server", () => import("../phase20/db-mock"));
vi.mock("../../packages/permissions/src/server", () => import("../phase20/db-mock"));
vi.mock("@/server/authorization-context", async () => {
  const db = await import("../phase20/db-mock");
  return {
    ...db,
    getVerifiedSchoolActorWithSession: async () => ({
      actor: await db.getVerifiedSchoolActor(),
    }),
  };
});
vi.mock("@/server/workspace/workspace.service", () => import("../phase20/db-mock"));
vi.mock("@/server/mobile/mobile-core.service", async (orig) => orig());

import {
  __getPhase20Store,
  __resetPhase20Mocks,
  __setMockActor,
  __setMockTx,
} from "../phase20/db-mock";
import {
  createAttendanceCorrectionRequest,
  decideAttendanceCorrectionRequest,
} from "@/server/attendance/attendance-employee.service";
import {
  getStudentDailyRegister,
  getStudentPeriodRegister,
  markStudentDailyAttendanceBatch,
  markStudentPeriodAttendanceBatch,
  transitionStudentAttendanceSession,
} from "@/server/attendance/attendance-student.service";
import { decideLeaveApplication } from "@/server/attendance/leave.service";
import { processMobileOfflineSync } from "@/server/mobile/mobile-core.service";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000010";
const BRANCH_A = "00000000-0000-4000-8000-000000000101";
const BRANCH_B = "00000000-0000-4000-8000-000000000102";
const SESSION_ID = "00000000-0000-4000-8000-000000000201";
const CLASS_ID = "00000000-0000-4000-8000-000000000301";
const SECTION_A = "00000000-0000-4000-8000-000000000302";
const SECTION_B = "00000000-0000-4000-8000-000000000303";
const TEACHER_USER = "00000000-0000-4000-8000-000000000091";
const TEACHER_MEM = "00000000-0000-4000-8000-000000000021";
const TEACHER_EMP = "00000000-0000-4000-8000-000000000791";
const ADMIN_USER = "00000000-0000-4000-8000-000000000092";
const STU_1 = "00000000-0000-4000-8000-000000000401";
const STU_2 = "00000000-0000-4000-8000-000000000402";
const STU_3 = "00000000-0000-4000-8000-000000000403";
const ENR_1 = "00000000-0000-4000-8000-000000000501";
const ENR_2 = "00000000-0000-4000-8000-000000000502";
const ENR_3_BR_B = "00000000-0000-4000-8000-000000000503";

describe("Phase 3 Teacher Attendance, Concurrency, Period Mode, Corrections & Leave Scope", () => {
  const extraClassTeacherAssignments: Array<Record<string, unknown>> = [];
  const extraSubstitutes: Array<Record<string, unknown>> = [];
  const extraSyncOps: Array<Record<string, unknown>> = [];

  beforeEach(() => {
    __resetPhase20Mocks();
    extraClassTeacherAssignments.length = 0;
    extraSubstitutes.length = 0;
    extraSyncOps.length = 0;
    const store = __getPhase20Store();
    __setMockTx({
      classTeacherAssignment: {
        findMany: async (args?: { where?: Record<string, unknown> }) =>
          extraClassTeacherAssignments.filter((r) =>
            !args?.where?.employeeId || r.employeeId === args.where.employeeId,
          ),
        findFirst: async (args?: { where?: Record<string, unknown> }) =>
          extraClassTeacherAssignments.find((r) =>
            (!args?.where?.employeeId || r.employeeId === args.where.employeeId) &&
            (!args?.where?.sectionId || r.sectionId === args.where.sectionId),
          ) ?? null,
      },
      substituteTeacherAssignment: {
        findFirst: async (args?: { where?: Record<string, unknown> }) =>
          extraSubstitutes.find((r) =>
            (!args?.where?.substituteTeacherEmployeeId ||
              r.substituteTeacherEmployeeId === args.where.substituteTeacherEmployeeId) &&
            (!args?.where?.baseEntryId || r.baseEntryId === args.where.baseEntryId),
          ) ?? null,
      },
      mobileSyncOperation: {
        findUnique: async (args?: { where?: { schoolId_userId_idempotencyKey?: { idempotencyKey?: string } } }) =>
          extraSyncOps.find(
            (op) => op.idempotencyKey === args?.where?.schoolId_userId_idempotencyKey?.idempotencyKey,
          ) ?? null,
        upsert: async (args: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
          const idx = extraSyncOps.findIndex((o) => o.idempotencyKey === args.create.idempotencyKey);
          if (idx >= 0) {
            extraSyncOps[idx] = { ...extraSyncOps[idx], ...args.update };
            return extraSyncOps[idx];
          }
          extraSyncOps.push(args.create);
          return args.create;
        },
      },
      mobileSchoolPolicy: {
        findUnique: async () => ({ offlineDraftsEnabled: true }),
      },
      studentAccountLink: {
        findFirst: async () => null,
      },
      guardianAccountLink: {
        findFirst: async () => null,
      },
      studentGuardianRelationship: {
        findMany: async () => [],
      },
    });
    store.branches.push(
      { id: BRANCH_A, schoolId: SCHOOL_ID, name: "Branch A", code: "BA" },
      { id: BRANCH_B, schoolId: SCHOOL_ID, name: "Branch B", code: "BB" },
    );
    store.academicClasses.push({
      id: CLASS_ID,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      code: "VIII",
      name: "Grade 8",
    });
    store.classSections.push(
      {
        id: SECTION_A,
        schoolId: SCHOOL_ID,
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        code: "A",
        name: "A",
        classTeacherEmployeeId: TEACHER_EMP,
        assistantClassTeacherEmployeeId: null,
      },
      {
        id: SECTION_B,
        schoolId: SCHOOL_ID,
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        code: "B",
        name: "B",
        classTeacherEmployeeId: null,
        assistantClassTeacherEmployeeId: null,
      },
    );
    store.employeeAccountLinks.push({
      id: "link-t1",
      schoolId: SCHOOL_ID,
      userId: TEACHER_USER,
      membershipId: TEACHER_MEM,
      employeeId: TEACHER_EMP,
      status: "ACTIVE",
    });
    store.teacherAcademicAssignments.push({
      id: "assign-1",
      schoolId: SCHOOL_ID,
      employeeId: TEACHER_EMP,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      academicSessionId: SESSION_ID,
      status: "ACTIVE",
      effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
      effectiveTo: null,
    });
    store.students.push(
      { id: STU_1, schoolId: SCHOOL_ID, admissionNumber: "ADM-01", preferredDisplayName: "Zoya Khan", status: "ACTIVE" },
      { id: STU_2, schoolId: SCHOOL_ID, admissionNumber: "ADM-02", preferredDisplayName: "Aarav Sharma", status: "ACTIVE" },
      { id: STU_3, schoolId: SCHOOL_ID, admissionNumber: "ADM-03", preferredDisplayName: "Other Branch Student", status: "ACTIVE" },
    );
    store.studentEnrollments.push(
      {
        id: ENR_1,
        schoolId: SCHOOL_ID,
        studentId: STU_1,
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        className: "Grade 8",
        sectionName: "A",
        rollNumber: "10",
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: ENR_2,
        schoolId: SCHOOL_ID,
        studentId: STU_2,
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        className: "Grade 8",
        sectionName: "A",
        rollNumber: "2",
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: ENR_3_BR_B,
        schoolId: SCHOOL_ID,
        studentId: STU_3,
        branchId: BRANCH_B,
        academicSessionId: SESSION_ID,
        className: "Grade 8",
        sectionName: "A",
        rollNumber: "1",
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
    );
    __setMockActor({
      userId: TEACHER_USER,
      membershipId: TEACHER_MEM,
      permissions: [
        "attendance.view",
        "attendance.mark",
        "attendance.submit",
        "attendance.correct",
        "leave.view_assigned",
        "leave.approve",
      ],
      hasSchoolWideAccess: false,
      authorizedBranchIds: [BRANCH_A],
    });
  });

  it("sorts rolls naturally, returns separated status counts, and rejects wrong-branch enrollments or duplicates", async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const reg = await getStudentDailyRegister({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
    });
    // Roll "2" sorts cleanly before Roll "10"
    expect(reg.roster.map((r) => r.rollNumber)).toEqual(["2", "10"]);
    expect(reg.summary.lateCount).toBe(0);
    expect(reg.summary.halfDayCount).toBe(0);

    // Reject duplicate studentId in payload
    await expect(
      markStudentDailyAttendanceBatch({
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_A,
        attendanceDate: todayIso,
        submitImmediately: false,
        records: [
          { studentId: STU_1, studentEnrollmentId: ENR_1, status: "PRESENT", lateMinutes: 0 },
          { studentId: STU_1, studentEnrollmentId: ENR_1, status: "ABSENT", lateMinutes: 0 },
        ],
      }),
    ).rejects.toMatchObject({ code: "DUPLICATE_STUDENT", status: 400 });

    // Reject wrong branch enrollment ID (cross-branch tampering)
    await expect(
      markStudentDailyAttendanceBatch({
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_A,
        attendanceDate: todayIso,
        submitImmediately: false,
        records: [
          { studentId: STU_3, studentEnrollmentId: ENR_3_BR_B, status: "PRESENT", lateMinutes: 0 },
        ],
      }),
    ).rejects.toMatchObject({ code: "INVALID_ENROLLMENT", status: 400 });
  });

  it("detects same-second concurrent edits with 409 VERSION_CONFLICT and blocks empty/re-submit (P0-02 & P0-08)", async () => {
    const todayIso = new Date().toISOString().slice(0, 10);

    const first = await markStudentDailyAttendanceBatch({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
      submitImmediately: false,
      expectedVersion: 0,
      records: [
        { studentId: STU_1, studentEnrollmentId: ENR_1, status: "LATE", lateMinutes: 12 },
        { studentId: STU_2, studentEnrollmentId: ENR_2, status: "HALF_DAY", lateMinutes: 0 },
      ],
    });
    expect(first.session.markedCount).toBe(2);

    const regAfterFirst = await getStudentDailyRegister({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
    });
    expect(regAfterFirst.summary.lateCount).toBe(1);
    expect(regAfterFirst.summary.halfDayCount).toBe(1);
    expect(regAfterFirst.summary.presentCount).toBe(0);
    expect(regAfterFirst.roster[0]?.recordId).toBeTruthy();

    const versionT1 = regAfterFirst.session!.version;

    // Ensure strictly advancing ms within the same second on mock clock
    await new Promise((r) => setTimeout(r, 5));

    // Device B saves using T1 -> succeeds and advances version
    await markStudentDailyAttendanceBatch({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
      submitImmediately: false,
      expectedVersion: versionT1,
      records: [
        { studentId: STU_1, studentEnrollmentId: ENR_1, status: "PRESENT", lateMinutes: 0 },
        { studentId: STU_2, studentEnrollmentId: ENR_2, status: "HALF_DAY", lateMinutes: 0 },
      ],
    });

    // Stale Device A saves with old T1 -> rejected with 409 VERSION_CONFLICT
    await expect(
      markStudentDailyAttendanceBatch({
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_A,
        attendanceDate: todayIso,
        submitImmediately: false,
        expectedVersion: versionT1,
        records: [
          { studentId: STU_1, studentEnrollmentId: ENR_1, status: "ABSENT", lateMinutes: 0 },
        ],
      }),
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT", status: 409 });

    // Late minutes cleared cleanly when toggled back to PRESENT
    const regAfterPresent = await getStudentDailyRegister({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
    });
    expect(regAfterPresent.roster.find((r) => r.studentId === STU_1)?.lateMinutes).toBe(0);

    // Submit without attendance.submit permission fails with 403
    __setMockActor({ permissions: ["attendance.view", "attendance.mark"] });
    await expect(
      transitionStudentAttendanceSession({ sessionId: first.session.id, action: "SUBMIT" }),
    ).rejects.toMatchObject({ status: 403 });

    // Submit cleanly with permission & block duplicate SUBMIT
    __setMockActor({ permissions: ["attendance.view", "attendance.mark", "attendance.submit"] });
    const sub = await transitionStudentAttendanceSession({
      sessionId: first.session.id,
      action: "SUBMIT",
      expectedVersion: regAfterPresent.session!.version,
    });
    expect(sub.session.submissionState).toBe("SUBMITTED");

    await expect(
      transitionStudentAttendanceSession({ sessionId: first.session.id, action: "SUBMIT" }),
    ).rejects.toMatchObject({ code: "ALREADY_SUBMITTED", status: 409 });
  });

  it("handles large classroom batches (>250 students) and period registers cleanly", async () => {
    const store = __getPhase20Store();
    const todayIso = new Date().toISOString().slice(0, 10);
    const largeRecords: Array<{
      studentId: string;
      studentEnrollmentId: string;
      status: "PRESENT";
      lateMinutes: number;
    }> = [];
    for (let i = 1; i <= 265; i += 1) {
      const hex = i.toString(16).padStart(4, "0");
      const sid = `00000000-0000-4000-9000-00000000${hex}`;
      const eid = `00000000-0000-4000-9100-00000000${hex}`;
      store.students.push({
        id: sid,
        schoolId: SCHOOL_ID,
        admissionNumber: `LRG-${i}`,
        preferredDisplayName: `Student ${i}`,
        status: "ACTIVE",
      });
      store.studentEnrollments.push({
        id: eid,
        schoolId: SCHOOL_ID,
        studentId: sid,
        branchId: BRANCH_A,
        academicSessionId: SESSION_ID,
        className: "Grade 8",
        sectionName: "A",
        rollNumber: String(i + 100),
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      });
      largeRecords.push({
        studentId: sid,
        studentEnrollmentId: eid,
        status: "PRESENT",
        lateMinutes: 0,
      });
    }

    const largeRes = await markStudentDailyAttendanceBatch({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
      submitImmediately: false,
      records: largeRecords,
    });
    expect(largeRes.session.markedCount).toBe(265);

    // Period register + period correction approval
    const ttEntryId = "00000000-0000-4000-8000-000000000601";
    const ttVerId = "00000000-0000-4000-8000-000000000602";
    const subjId = "00000000-0000-4000-8000-000000000603";
    store.timetableEntries.push({
      id: ttEntryId,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      sectionId: SECTION_A,
      subjectId: subjId,
      versionId: ttVerId,
      primaryTeacherEmployeeId: TEACHER_EMP,
    });

    const pReg = await getStudentPeriodRegister({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      timetableEntryId: ttEntryId,
      attendanceDate: todayIso,
    });
    expect(pReg.timetableEntryId).toBe(ttEntryId);

    await markStudentPeriodAttendanceBatch({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      timetableEntryId: ttEntryId,
      timetableVersionId: ttVerId,
      subjectId: subjId,
      attendanceDate: todayIso,
      records: [{ studentId: STU_1, studentEnrollmentId: ENR_1, status: "ABSENT", lateMinutes: 0 }],
    });

    const periodRow = store.studentPeriodAttendances.find((p) => p.studentId === STU_1)!;
    const corr = await createAttendanceCorrectionRequest({
      branchId: BRANCH_A,
      targetDomain: "STUDENT_PERIOD",
      targetRecordId: periodRow.id as string,
      attendanceDate: todayIso,
      requestedStatus: "PRESENT",
      reason: "Student entered laboratory right as attendance closed",
    });

    // Duplicate PENDING request rejected
    await expect(
      createAttendanceCorrectionRequest({
        branchId: BRANCH_A,
        targetDomain: "STUDENT_PERIOD",
        targetRecordId: periodRow.id as string,
        attendanceDate: todayIso,
        requestedStatus: "PRESENT",
        reason: "Duplicate attempt",
      }),
    ).rejects.toMatchObject({ code: "DUPLICATE_PENDING_CORRECTION", status: 409 });

    __setMockActor({
      userId: ADMIN_USER,
      permissions: ["attendance.approve"],
      hasSchoolWideAccess: true,
    });
    const decided = await decideAttendanceCorrectionRequest(corr.id, {
      action: "APPROVE",
      reviewNotes: "Approved by coordinator",
    });
    expect(decided.status).toBe("APPROVED");
    expect(
      store.studentPeriodAttendances.find((p) => p.id === periodRow.id)?.status,
    ).toBe("PRESENT");
  });

  it("blocks cross-branch student leave approvals and safely syncs non-UUID offline attendance drafts", async () => {
    const store = __getPhase20Store();
    store.leaveTypes.push({ id: "lt-1", schoolId: SCHOOL_ID, code: "ML", name: "Medical", isPaid: false });
    store.leaveApplications.push({
      id: "lv-branch-b",
      schoolId: SCHOOL_ID,
      branchId: BRANCH_B,
      academicSessionId: SESSION_ID,
      applicantKind: "STUDENT",
      studentId: STU_3,
      employeeId: null,
      leaveTypeId: "lt-1",
      startDate: new Date("2026-12-29T00:00:00.000Z"),
      endDate: new Date("2026-12-29T00:00:00.000Z"),
      calculatedDaysHundredths: 100,
      status: "SUBMITTED",
      currentStep: 1,
      totalSteps: 1,
      submittedByUserId: "parent-1",
      approvals: [],
    });

    // Teacher in Branch A cannot approve Branch B student even if class name matches
    await expect(
      decideLeaveApplication("lv-branch-b", { action: "APPROVE" }),
    ).rejects.toMatchObject({ status: 403 });

    // Offline draft sync with non-UUID resourceId, millisecond expectedVersion, and conflict check
    const todayIso = new Date().toISOString().slice(0, 10);
    const syncSeed = await processMobileOfflineSync({
      deviceKeyId: "android-emulator-device-key-0001",
      operations: [
        {
          localOperationId: "loc-att-1",
          idempotencyKey: "sync-att-key-0001",
          operationType: "TEACHER_ATTENDANCE_DRAFT",
          resourceId: `${CLASS_ID}:${SECTION_A}:${todayIso}`,
          expectedVersion: 0,
          clientCreatedAt: new Date().toISOString(),
          payload: {
            branchId: BRANCH_A,
            academicSessionId: SESSION_ID,
            academicClassId: CLASS_ID,
            sectionId: SECTION_A,
            attendanceDate: todayIso,
            records: [
              {
                studentId: STU_1,
                studentEnrollmentId: ENR_1,
                status: "LATE",
                lateMinutes: 15,
                remarks: "Bus delayed",
              },
              {
                studentId: STU_2,
                studentEnrollmentId: ENR_2,
                status: "PRESENT",
                lateMinutes: 0,
              },
            ],
          },
        },
      ],
    });
    expect(syncSeed.results[0]?.status).toBe("SYNCED");
    expect(typeof syncSeed.results[0]?.serverVersion).toBe("number");
    const regSynced = await getStudentDailyRegister({
      branchId: BRANCH_A,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_A,
      attendanceDate: todayIso,
    });
    expect(regSynced.summary.lateCount).toBe(1);
    expect(regSynced.roster.find((r) => r.studentId === STU_1)?.lateMinutes).toBe(15);

    // Offline draft with stale ms version triggers CONFLICT (not overwritten)
    const syncStale = await processMobileOfflineSync({
      deviceKeyId: "android-emulator-device-key-0001",
      operations: [
        {
          localOperationId: "loc-att-2",
          idempotencyKey: "sync-att-key-0002",
          operationType: "TEACHER_ATTENDANCE_DRAFT",
          resourceId: `${CLASS_ID}:${SECTION_A}:${todayIso}`,
          expectedVersion: 1700000000000,
          clientCreatedAt: new Date().toISOString(),
          payload: {
            branchId: BRANCH_A,
            academicSessionId: SESSION_ID,
            academicClassId: CLASS_ID,
            sectionId: SECTION_A,
            attendanceDate: todayIso,
            records: [
              {
                studentId: STU_1,
                studentEnrollmentId: ENR_1,
                status: "ABSENT",
                lateMinutes: 0,
              },
            ],
          },
        },
      ],
    });
    expect(syncStale.results[0]?.status).toBe("CONFLICT");
  });
});
