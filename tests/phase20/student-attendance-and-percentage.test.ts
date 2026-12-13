import { beforeEach, describe, expect, it } from "vitest";
import {
  __getPhase20Store,
  __resetPhase20Mocks,
  __setMockActor,
} from "./db-mock";
import {
  createAttendancePolicy,
  getStudentDailyRegister,
  markStudentDailyAttendanceBatch,
  markStudentPeriodAttendanceBatch,
  reconcileStudentDailyAndPeriod,
  transitionStudentAttendanceSession,
} from "@/server/attendance/attendance-student.service";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000010";
const BRANCH_ID = "00000000-0000-4000-8000-000000000101";
const SESSION_ID = "00000000-0000-4000-8000-000000000201";
const CLASS_ID = "00000000-0000-4000-8000-000000000301";
const SECTION_ID = "00000000-0000-4000-8000-000000000302";
const STU_1 = "00000000-0000-4000-8000-000000000401";
const STU_2 = "00000000-0000-4000-8000-000000000402";
const STU_NOT_ENROLLED = "00000000-0000-4000-8000-000000000403";
const ENR_1 = "00000000-0000-4000-8000-000000000501";
const ENR_2 = "00000000-0000-4000-8000-000000000502";
const ENR_FUTURE = "00000000-0000-4000-8000-000000000503";

describe("Phase 20 Student Attendance, Roster Dates, Period Reconciliation & Alerts", () => {
  beforeEach(() => {
    __resetPhase20Mocks();
    const store = __getPhase20Store();
    store.academicClasses.push({
      id: CLASS_ID,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      code: "VIII",
      name: "Class VIII",
    });
    store.classSections.push({
      id: SECTION_ID,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      code: "A",
      name: "Section A",
    });
    store.students.push(
      { id: STU_1, schoolId: SCHOOL_ID, admissionNumber: "ADM-1", preferredDisplayName: "Aarav Sharma", status: "ACTIVE" },
      { id: STU_2, schoolId: SCHOOL_ID, admissionNumber: "ADM-2", preferredDisplayName: "Diya Nair", status: "ACTIVE" },
      { id: STU_NOT_ENROLLED, schoolId: SCHOOL_ID, admissionNumber: "ADM-3", preferredDisplayName: "Late Admitted Student", status: "ACTIVE" },
    );
    store.studentEnrollments.push(
      {
        id: ENR_1,
        schoolId: SCHOOL_ID,
        studentId: STU_1,
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        className: "Class VIII",
        sectionName: "Section A",
        rollNumber: "1",
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: ENR_2,
        schoolId: SCHOOL_ID,
        studentId: STU_2,
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        className: "Class VIII",
        sectionName: "Section A",
        rollNumber: "2",
        enrollmentDate: new Date("2026-04-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: ENR_FUTURE,
        schoolId: SCHOOL_ID,
        studentId: STU_NOT_ENROLLED,
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        className: "Class VIII",
        sectionName: "Section A",
        rollNumber: "3",
        enrollmentDate: new Date("2026-06-01T00:00:00.000Z"),
        completionDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
      },
    );
  });

  it("loads historical roster accurately, keeps NOT_MARKED out of ABSENT alerts, and triggers deduplicated absence alerts upon submit", async () => {
    const reg = await getStudentDailyRegister({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_ID,
      attendanceDate: "2026-05-04",
    });

    // Late-enrolled student starting 2026-06-01 must NOT appear on 2026-05-04!
    expect(reg.roster.map((r) => r.studentId)).toEqual([STU_1, STU_2]);
    expect(reg.roster[0]?.percentageSummary.status).toBe("UNAVAILABLE");

    // Draft save with ABSENT must NOT queue guardian/student alerts yet
    const draftRes = await markStudentDailyAttendanceBatch({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_ID,
      attendanceDate: "2026-05-04",
      submitImmediately: false,
      records: [
        { studentId: STU_1, studentEnrollmentId: ENR_1, status: "NOT_MARKED", lateMinutes: 0 },
        { studentId: STU_2, studentEnrollmentId: ENR_2, status: "ABSENT", lateMinutes: 0 },
      ],
    });
    expect(draftRes.alertsQueued).toBe(0);
    expect(__getPhase20Store().studentAttendanceAlerts).toHaveLength(0);

    // Explicitly submitting triggers alert ONCE for ABSENT, never for NOT_MARKED
    const submitted = await transitionStudentAttendanceSession({
      sessionId: draftRes.session.id,
      action: "SUBMIT",
    });
    expect(submitted.alertsQueued).toBe(1);
    expect(__getPhase20Store().studentAttendanceAlerts).toHaveLength(1);
    expect(__getPhase20Store().studentAttendanceAlerts[0]?.studentId).toBe(STU_2);

    // Submitting/Finalizing again deduplicates rather than creating duplicate alerts
    const finalized = await transitionStudentAttendanceSession({
      sessionId: draftRes.session.id,
      action: "FINALIZE",
    });
    expect(finalized.alertsQueued).toBe(0);
    expect(__getPhase20Store().studentAttendanceAlerts).toHaveLength(1);

    // Direct overwrite of FINALIZED session is strictly blocked with SESSION_FINALIZED (409)
    await expect(
      markStudentDailyAttendanceBatch({
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_ID,
        attendanceDate: "2026-05-04",
        submitImmediately: true,
        records: [{ studentId: STU_1, studentEnrollmentId: ENR_1, status: "PRESENT", lateMinutes: 0 }],
      }),
    ).rejects.toMatchObject({ code: "SESSION_FINALIZED", status: 409 });
  });

  it("enforces teaching group membership on elective periods and flags daily vs period discrepancies without double-counting", async () => {
    const store = __getPhase20Store();
    const ttEntryId = "00000000-0000-4000-8000-000000000601";
    const ttVerId = "00000000-0000-4000-8000-000000000602";
    const subjId = "00000000-0000-4000-8000-000000000603";
    const tgId = "00000000-0000-4000-8000-000000000604";

    store.timetableEntries.push({
      id: ttEntryId,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      sectionId: SECTION_ID,
      teachingGroupId: tgId,
      subjectId: subjId,
      primaryTeacherEmployeeId: "00000000-0000-4000-8000-000000000701",
    });
    // Only STU_1 is enrolled in the elective group tgId; STU_2 is NOT
    store.teachingGroupMembers.push({
      id: "tgm-1",
      schoolId: SCHOOL_ID,
      teachingGroupId: tgId,
      studentId: STU_1,
      studentEnrollmentId: ENR_1,
    });

    await expect(
      markStudentPeriodAttendanceBatch({
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_ID,
        teachingGroupId: tgId,
        timetableEntryId: ttEntryId,
        timetableVersionId: ttVerId,
        subjectId: subjId,
        attendanceDate: "2026-05-05",
        records: [{ studentId: STU_2, studentEnrollmentId: ENR_2, status: "ABSENT", lateMinutes: 0 }],
      }),
    ).rejects.toMatchObject({ code: "NOT_IN_TEACHING_GROUP", status: 409 });

    await markStudentDailyAttendanceBatch({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_ID,
      attendanceDate: "2026-05-05",
      submitImmediately: true,
      records: [{ studentId: STU_1, studentEnrollmentId: ENR_1, status: "ABSENT", lateMinutes: 0 }],
    });

    await markStudentPeriodAttendanceBatch({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_ID,
      teachingGroupId: tgId,
      timetableEntryId: ttEntryId,
      timetableVersionId: ttVerId,
      subjectId: subjId,
      attendanceDate: "2026-05-05",
      records: [{ studentId: STU_1, studentEnrollmentId: ENR_1, status: "PRESENT", lateMinutes: 0 }],
    });

    const reconciled = await reconcileStudentDailyAndPeriod({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      academicClassId: CLASS_ID,
      sectionId: SECTION_ID,
      attendanceDate: "2026-05-05",
    });
    expect(reconciled.discrepancyCount).toBe(1);
    expect(reconciled.discrepancies[0]?.studentId).toBe(STU_1);
    // Authoritative daily record remains ABSENT and becomes discrepancy-flagged instead of being silently overwritten
    const dailyRec = store.studentDailyAttendances.find((d) => d.studentId === STU_1);
    expect(dailyRec?.status).toBe("ABSENT");
    expect(dailyRec?.isDiscrepancyFlagged).toBe(true);
  });

  it("versions effective-dated attendance policies and restricts scoped teachers from unauthorized classes", async () => {
    const p1 = await createAttendancePolicy({
      audience: "STUDENT",
      targetScope: "SCHOOL",
      name: "Standard Policy",
      recordingMethod: "DAILY_ONLY",
    });
    const p2 = await createAttendancePolicy({
      audience: "STUDENT",
      targetScope: "SCHOOL",
      name: "Standard Policy Revised",
      recordingMethod: "DAILY_AND_PERIOD",
    });
    expect(p1.versionNumber).toBe(1);
    expect(p2.versionNumber).toBe(2);

    const store = __getPhase20Store();
    store.employeeAccountLinks.push({
      id: "link-t1",
      schoolId: SCHOOL_ID,
      userId: "00000000-0000-4000-8000-000000000099",
      membershipId: "00000000-0000-4000-8000-000000000020",
      employeeId: "00000000-0000-4000-8000-000000000799",
      status: "ACTIVE",
    });
    __setMockActor({
      userId: "00000000-0000-4000-8000-000000000099",
      permissions: ["attendance.mark", "attendance.view"],
      hasSchoolWideAccess: false,
      authorizedBranchIds: [BRANCH_ID],
    });

    await expect(
      markStudentDailyAttendanceBatch({
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        academicClassId: CLASS_ID,
        sectionId: SECTION_ID,
        attendanceDate: "2026-05-06",
        submitImmediately: false,
        records: [{ studentId: STU_1, studentEnrollmentId: ENR_1, status: "PRESENT", lateMinutes: 0 }],
      }),
    ).rejects.toMatchObject({ code: "TEACHER_CLASS_FORBIDDEN", status: 403 });
  });
});
