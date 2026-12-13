import { beforeEach, describe, expect, it } from "vitest";
import { __getPhase20Store, __resetPhase20Mocks, __setMockActor } from "./db-mock";
import {
  adjustLeaveBalance,
  createLeavePolicy,
  decideLeaveApplication,
  runLeaveCycleAccrual,
  seedDefaultLeaveTypes,
  submitLeaveApplication,
} from "@/server/attendance/leave.service";
import { finalizeMonthlyEmployeeAttendance } from "@/server/attendance/attendance-employee.service";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000010";
const BRANCH_ID = "00000000-0000-4000-8000-000000000101";
const SESSION_ID = "00000000-0000-4000-8000-000000000201";
const TEACHER_EMP_ID = "00000000-0000-4000-8000-000000000701";
const APPLICANT_USER_ID = "00000000-0000-4000-8000-000000000001";
const APPROVER_USER_ID = "00000000-0000-4000-8000-000000000055";

describe("Phase 20 Leave Balances, Holiday Exclusions, Approvals & Timetable Substitutes", () => {
  beforeEach(() => {
    __resetPhase20Mocks();
    const store = __getPhase20Store();
    store.employees.push({
      id: TEACHER_EMP_ID,
      schoolId: SCHOOL_ID,
      employeeCode: "TCH-101",
      displayName: "Meera Krishnan",
      categoryKey: "TEACHING",
      isTeacher: true,
      currentBranchId: BRANCH_ID,
      status: "ACTIVE",
      joiningDate: new Date("2026-01-01T00:00:00.000Z"),
    });
    // Add an AcademicHoliday on Wednesday 2026-05-13
    store.academicHolidays.push({
      id: "hol-1",
      schoolId: SCHOOL_ID,
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      title: "Founders Day Holiday",
      startDate: new Date("2026-05-13T00:00:00.000Z"),
      endDate: new Date("2026-05-13T00:00:00.000Z"),
      isWorkingOverride: false,
    });
    // Add a published Phase 19 timetable slot for Thursday (weekday 4) May 14
    store.timetableVersions.push({
      id: "ttv-pub-1",
      schoolId: SCHOOL_ID,
      status: "PUBLISHED",
    });
    store.timetableEntries.push({
      id: "tte-1",
      schoolId: SCHOOL_ID,
      versionId: "ttv-pub-1",
      primaryTeacherEmployeeId: TEACHER_EMP_ID,
      weekday: 4, // Thursday 2026-05-14
      startTime: "09:00",
      endTime: "09:45",
    });
  });

  it("seeds leave types, runs idempotent cycle accrual, excludes holidays, blocks self-approval, and detects timetable substitutes on approval", async () => {
    const seeded = await seedDefaultLeaveTypes();
    expect(seeded.createdCount).toBeGreaterThanOrEqual(8);
    const clType = __getPhase20Store().leaveTypes.find((lt) => lt.code === "CL")!;
    const clId = clType.id as string;

    await createLeavePolicy({
      leaveTypeId: clId,
      name: "Teaching Casual Leave",
      annualEntitlementHundredths: 1200,
      accrualFrequency: "MONTHLY",
      accrualAmountHundredths: 100,
      approvalLevels: 1,
      allowSelfApproval: false,
      countNonWorkingDays: false,
    });

    const accrual1 = await runLeaveCycleAccrual({ yearCycle: 2026, cycleKey: "2026-05" });
    expect(accrual1.creditedCount).toBe(1);
    // Repeat cycle execution is a strict no-op
    const accrualDup = await runLeaveCycleAccrual({ yearCycle: 2026, cycleKey: "2026-05" });
    expect(accrualDup.creditedCount).toBe(0);
    expect(accrualDup.skippedDuplicateCount).toBe(1);

    await adjustLeaveBalance({
      employeeId: TEACHER_EMP_ID,
      leaveTypeId: clId,
      yearCycle: 2026,
      txType: "OPENING",
      deltaHundredths: 400, // total 5.0 days available
      reason: "Opening annual carry pool",
    });

    // Request May 12 (Tue), May 13 (Wed HOLIDAY), May 14 (Thu) => exactly 2.0 working days (200 hundredths)!
    const sub = await submitLeaveApplication({
      branchId: BRANCH_ID,
      academicSessionId: SESSION_ID,
      applicantKind: "EMPLOYEE",
      employeeId: TEACHER_EMP_ID,
      leaveTypeId: clId,
      startDate: "2026-05-12",
      endDate: "2026-05-14",
      unitDuration: "FULL_DAY",
      generalReason: "Family medical travel",
    });

    expect(sub.breakdown.holidaysExcludedCount).toBe(1);
    expect(sub.application.calculatedDaysHundredths).toBe(200);
    const balAfterReserve = __getPhase20Store().leaveBalances.find((b) => b.employeeId === TEACHER_EMP_ID)!;
    expect(balAfterReserve.pendingReservedHundredths).toBe(200);
    expect(balAfterReserve.availableHundredths).toBe(300);

    // Concurrent overdraw exceeding 3.0 remaining days must fail cleanly with INSUFFICIENT_LEAVE_BALANCE
    await expect(
      submitLeaveApplication({
        branchId: BRANCH_ID,
        academicSessionId: SESSION_ID,
        applicantKind: "EMPLOYEE",
        employeeId: TEACHER_EMP_ID,
        leaveTypeId: clId,
        startDate: "2026-05-18",
        endDate: "2026-05-22", // 5 working days > 3 available
        unitDuration: "FULL_DAY",
        generalReason: "Attempt overdraw",
      }),
    ).rejects.toMatchObject({ code: "INSUFFICIENT_LEAVE_BALANCE", status: 409 });

    // Separation of duties: applicant cannot self-approve
    await expect(
      decideLeaveApplication(sub.application.id, { action: "APPROVE" }),
    ).rejects.toMatchObject({ code: "SELF_APPROVAL_BLOCKED", status: 403 });

    // Separate authorized HR/Principal approver approves -> balance deducted + substitute slot detected for May 14
    __setMockActor({ userId: APPROVER_USER_ID });
    const approved = await decideLeaveApplication(sub.application.id, {
      action: "APPROVE",
      comments: "Substitute coordinator notified",
    });
    expect(approved.application.status).toBe("APPROVED");
    expect(approved.substituteRequirements).toHaveLength(1);
    expect(approved.substituteRequirements[0]?.date).toBe("2026-05-14");

    const balAfterApprove = __getPhase20Store().leaveBalances.find((b) => b.employeeId === TEACHER_EMP_ID)!;
    expect(balAfterApprove.pendingReservedHundredths).toBe(0);
    expect(balAfterApprove.usedHundredths).toBe(200);
    expect(balAfterApprove.availableHundredths).toBe(300);

    // Finalize May attendance, THEN cancel approved leave -> balance restored + reconciliation correction opened!
    await finalizeMonthlyEmployeeAttendance({ branchId: BRANCH_ID, yearMonth: "2026-05", allowWithExceptions: true });
    __getPhase20Store().employeeDailyAttendances.push({
      id: "eda-finalized-1",
      schoolId: SCHOOL_ID,
      branchId: BRANCH_ID,
      employeeId: TEACHER_EMP_ID,
      attendanceDate: new Date("2026-05-12T00:00:00.000Z"),
      status: "PAID_LEAVE",
      isFinalized: true,
      isLocked: true,
    });

    __setMockActor({ userId: APPLICANT_USER_ID });
    const cancelled = await decideLeaveApplication(sub.application.id, { action: "CANCEL" });
    expect(cancelled.application.status).toBe("CANCELLED");
    expect(cancelled.reconciliationCorrectionsCreated).toBe(1);
    const balAfterCancel = __getPhase20Store().leaveBalances.find((b) => b.employeeId === TEACHER_EMP_ID)!;
    expect(balAfterCancel.availableHundredths).toBe(500);
    expect(balAfterCancel.usedHundredths).toBe(0);
  });
});
