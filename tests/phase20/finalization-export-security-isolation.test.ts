import { rm } from "node:fs/promises";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { serializeAttendanceExportCsv } from "@arclivo/attendance";
import { getStorageRoot } from "@arclivo/storage";
import { join } from "node:path";
import { __getPhase20Store, __resetPhase20Mocks, __setMockActor, recordedAuditEvents } from "./db-mock";
import {
  createAttendanceCorrectionRequest,
  decideAttendanceCorrectionRequest,
  finalizeMonthlyEmployeeAttendance,
  generateAttendanceReportExport,
  recordEmployeePunch,
  reopenAttendanceLockPeriod,
} from "@/server/attendance/attendance-employee.service";
import DevAttendancePage from "@/app/dev/attendance/page";

const SCHOOL_A = "00000000-0000-4000-8000-000000000010";
const BRANCH_A1 = "00000000-0000-4000-8000-000000000101";
const BRANCH_A2 = "00000000-0000-4000-8000-000000000102";
const EMP_ID = "00000000-0000-4000-8000-000000000701";
const origNodeEnv = process.env.NODE_ENV;

describe("Phase 20 Finalization, Payroll Snapshot, Corrections, Formula Exports, Tenant/Branch Security & Prod Gate", () => {
  beforeEach(() => {
    __resetPhase20Mocks();
    __getPhase20Store().employees.push({
      id: EMP_ID,
      schoolId: SCHOOL_A,
      employeeCode: "ADM-10",
      displayName: "Vikram Menon",
      categoryKey: "ADMIN",
      isTeacher: false,
      currentBranchId: BRANCH_A1,
      status: "ACTIVE",
      joiningDate: new Date("2025-05-01T00:00:00.000Z"),
    });
  });

  afterAll(async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
    await rm(join(getStorageRoot(), "private", "schools", SCHOOL_A), { recursive: true, force: true }).catch(() => undefined);
  });

  it("blocks direct mutations after monthly finalization, generates verified PayrollAttendanceSnapshot + PDF export, and requires audited reopen", async () => {
    const recentIso = new Date().toISOString().slice(0, 10);
    const recentMonth = recentIso.slice(0, 7);

    // Open check-in -> incomplete checkout unresolved exception
    await recordEmployeePunch({
      branchId: BRANCH_A1,
      employeeId: EMP_ID,
      attendanceDate: recentIso,
      eventType: "CHECK_IN",
      source: "MANUAL_HR",
      sourceEventId: "fin-punch-1",
      deviceRecordedAt: `${recentIso}T09:05:00.000Z`,
    });

    // Strict finalization fails until exceptions resolved or allowWithExceptions explicitly acknowledged
    await expect(
      finalizeMonthlyEmployeeAttendance({ branchId: BRANCH_A1, yearMonth: recentMonth, allowWithExceptions: false }),
    ).rejects.toMatchObject({ code: "UNRESOLVED_ATTENDANCE_EXCEPTIONS", status: 409 });

    // Submit audited correction and approve from a second approver without mutating raw EmployeeAttendanceEvent
    const dailyId = __getPhase20Store().employeeDailyAttendances[0]!.id as string;
    const corr = await createAttendanceCorrectionRequest({
      branchId: BRANCH_A1,
      targetDomain: "EMPLOYEE_DAILY",
      targetRecordId: dailyId,
      attendanceDate: recentIso,
      requestedStatus: "PRESENT",
      requestedCheckIn: `${recentIso}T09:05:00.000Z`,
      requestedCheckOut: `${recentIso}T17:15:00.000Z`,
      reason: "Staff forgot biometric punch out due to parent seminar",
    });

    __setMockActor({ userId: "00000000-0000-4000-8000-000000000055" });
    const approvedCorr = await decideAttendanceCorrectionRequest(corr.id, { action: "APPROVE", reviewNotes: "Verified by Principal" });
    expect(approvedCorr.status).toBe("APPROVED");
    // Raw event log stays strictly preserved (1 CHECK_IN row, unedited)
    expect(__getPhase20Store().employeeAttendanceEvents).toHaveLength(1);
    expect(__getPhase20Store().employeeDailyAttendances[0]?.isIncompleteCheckout).toBe(false);

    // Monthly finalization succeeds cleanly now and generates Phase 21 PayrollAttendanceSnapshot with SHA-256 hash
    const finalized = await finalizeMonthlyEmployeeAttendance({
      branchId: BRANCH_A1,
      yearMonth: recentMonth,
      allowWithExceptions: false,
    });
    expect(finalized.snapshotsCreatedCount).toBe(1);
    expect(finalized.snapshots[0]?.presentDaysHundredths).toBe(100);
    expect(finalized.snapshots[0]?.snapshotHash).toMatch(/^[a-f0-9]{64}$/);

    // Subsequent punch during locked month fails with PERIOD_LOCKED (409)
    await expect(
      recordEmployeePunch({
        branchId: BRANCH_A1,
        employeeId: EMP_ID,
        attendanceDate: recentIso,
        eventType: "CHECK_OUT",
        source: "MANUAL_HR",
        sourceEventId: "fin-punch-blocked",
      }),
    ).rejects.toMatchObject({ code: "PERIOD_LOCKED", status: 409 });

    // Audited reopen unlocks the period cleanly
    await reopenAttendanceLockPeriod(finalized.lockPeriod.id, { reason: "Late approved duty slip audit" });
    expect(recordedAuditEvents.some((e) => e.action === "MONTHLY_ATTENDANCE_PERIOD_REOPENED")).toBe(true);

    // Export CSV sanitizes spreadsheet injection formulas & PDF generates signed private FileAsset
    const csv = serializeAttendanceExportCsv(["Name", "Remarks"], [["=cmd|' /C calc'!A0", "+SUM(A1:A2)"]]);
    expect(csv).not.toContain(",=cmd");
    expect(csv).toContain("'=cmd");

    const pdf = await generateAttendanceReportExport({
      branchId: BRANCH_A1,
      yearMonth: recentMonth,
      reportKind: "FINALIZED_PAYROLL_STATEMENT",
      format: "pdf",
    });
    expect(pdf.mimeType).toBe("application/pdf");
    expect(pdf.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(__getPhase20Store().fileAssets[0]?.category).toBe("ATTENDANCE");
  });

  it("enforces Branch Admin boundary and blocks /dev/attendance in production", async () => {
    __setMockActor({
      hasSchoolWideAccess: false,
      authorizedBranchIds: [BRANCH_A1],
    });

    // Attempting to access or finalize Branch A2 fails strictly at the permission/branch gate with 403
    await expect(
      finalizeMonthlyEmployeeAttendance({ branchId: BRANCH_A2, yearMonth: "2026-04", allowWithExceptions: false }),
    ).rejects.toMatchObject({ status: 403 });

    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    expect(() => DevAttendancePage()).toThrow("NEXT_NOT_FOUND");
  });
});
