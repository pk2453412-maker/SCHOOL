import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_QUEUE_NAME,
  SimulatedDevAttendanceDeviceAdapter,
  attendanceJobPayloadSchema,
  buildAttendanceImportTemplateFile,
  calculateEmployeeShiftSummary,
  calculateStudentAttendanceFromCounts,
  calculateStudentAttendancePercentage,
  createSignedQrChallenge,
  executeAttendanceBackgroundJob,
  generateAttendancePdf,
  isStudentEnrolledOnDate,
  parseCsvTable,
  parseXlsxBuffer,
  reconcileDailyAndPeriodAttendance,
  serializeAttendanceExportCsv,
  verifySignedQrChallenge,
} from "../src/index";
import {
  assertSeparationOfDutiesApproval,
  assertValidLeaveTransition,
  calculateLeaveDaysBreakdown,
  calculateProratedAccrualHundredths,
  computeAvailableLeaveHundredths,
} from "@arclivo/leave";

describe("Phase 20 @arclivo/attendance & @arclivo/leave Core Engines", () => {
  it("uses the same school policy for grouped web totals and individual mobile records", () => {
    const policy = {
      presentWeightForLateHundredths: 75,
      halfDayWeightHundredths: 25,
      countApprovedLeaveAsPresent: true,
      countExcusedAsPresent: false,
    };
    const counts = new Map([
      ["PRESENT", 2], ["LATE", 2], ["HALF_DAY", 2], ["APPROVED_LEAVE", 1],
      ["EXCUSED_ABSENCE", 1], ["ABSENT", 2], ["NOT_MARKED", 3], ["NOT_REQUIRED", 1],
    ] as const);
    const rows = Array.from(counts).flatMap(([status, count]) =>
      Array.from({ length: count }, () => ({ attendanceDate: "2026-07-15", status })),
    );
    const grouped = calculateStudentAttendanceFromCounts(counts, policy);
    expect(grouped).toEqual(calculateStudentAttendancePercentage(rows, policy));
    expect(grouped).toMatchObject({ percentage: 50, markedDays: 10, unmarkedDays: 3 });
    expect(calculateStudentAttendanceFromCounts(new Map([["NOT_MARKED", 3]]), policy))
      .toMatchObject({ status: "UNAVAILABLE", unmarkedDays: 3 });
  });

  it("computes student percentages excluding unmarked days and holidays, and reconciles daily vs period discrepancies", () => {
    const emptyRes = calculateStudentAttendancePercentage(
      [
        { attendanceDate: "2026-05-01", status: "NOT_MARKED" },
        { attendanceDate: "2026-05-02", status: "NOT_REQUIRED" },
      ],
      {
        presentWeightForLateHundredths: 100,
        halfDayWeightHundredths: 50,
        countApprovedLeaveAsPresent: false,
        countExcusedAsPresent: true,
      },
    );
    expect(emptyRes.status).toBe("UNAVAILABLE");

    const pct = calculateStudentAttendancePercentage(
      [
        { attendanceDate: "2026-05-01", status: "PRESENT" },
        { attendanceDate: "2026-05-02", status: "HALF_DAY" },
        { attendanceDate: "2026-05-03", status: "NOT_MARKED" }, // must NOT reduce numerator or count as ABSENT!
        { attendanceDate: "2026-05-04", status: "NOT_REQUIRED" }, // holiday ignored
        { attendanceDate: "2026-05-05", status: "ABSENT" },
      ],
      {
        presentWeightForLateHundredths: 100,
        halfDayWeightHundredths: 50,
        countApprovedLeaveAsPresent: false,
        countExcusedAsPresent: true,
      },
    );
    expect(pct.status).toBe("AVAILABLE");
    if (pct.status === "AVAILABLE") {
      expect(pct.markedDays).toBe(3);
      expect(pct.unmarkedDays).toBe(1);
      expect(pct.isProvisional).toBe(true);
      expect(pct.percentage).toBe(50); // (100 + 50 + 0) / 3 = 50%
    }

    expect(
      isStudentEnrolledOnDate({
        enrollmentDate: "2026-04-10",
        completionDate: "2026-06-30",
        targetDate: "2026-04-05",
        studentStatus: "ACTIVE",
      }),
    ).toBe(false);

    const discrepancies = reconcileDailyAndPeriodAttendance({
      attendanceDate: "2026-05-05",
      dailyRows: [{ studentId: "stu-1", status: "ABSENT" }],
      periodRows: [{ studentId: "stu-1", status: "PRESENT" }],
    });
    expect(discrepancies).toHaveLength(1);
  });

  it("calculates overnight employee shifts, break intervals, late/early flags, and refuses fabricating missing check-outs", () => {
    const overnightShift = {
      workShiftId: "sh-night",
      code: "SEC-NIGHT",
      name: "Security Night Shift",
      startTime: "20:00",
      endTime: "08:00",
      startMinute: 20 * 60,
      endMinute: 8 * 60,
      isOvernight: true,
      breakMinutes: 60,
      graceMinutes: 10,
    };
    const policy = {
      lateThresholdMinutes: 15,
      earlyDepartureThresholdMinutes: 15,
      minWorkingMinutes: 480,
      halfDayThresholdMinutes: 240,
      gracePeriodMinutes: 10,
    };

    const fullNight = calculateEmployeeShiftSummary({
      attendanceDate: "2026-05-10",
      shift: overnightShift,
      policy,
      events: [
        { id: "1", eventType: "CHECK_IN", occurredAt: "2026-05-10T20:20:00.000Z", source: "DEVICE_ADAPTER" },
        { id: "2", eventType: "BREAK_START", occurredAt: "2026-05-11T01:00:00.000Z", source: "DEVICE_ADAPTER" },
        { id: "3", eventType: "BREAK_END", occurredAt: "2026-05-11T01:45:00.000Z", source: "DEVICE_ADAPTER" },
        { id: "4", eventType: "CHECK_OUT", occurredAt: "2026-05-11T08:05:00.000Z", source: "DEVICE_ADAPTER" },
      ],
    });
    expect(fullNight.status).toBe("LATE"); // 20m late > 15m threshold
    expect(fullNight.lateMinutes).toBe(20);
    expect(fullNight.workedMinutes).toBe(660); // 11h45m minus 45m break = 660m
    expect(fullNight.isIncompleteCheckout).toBe(false);
    expect(fullNight.approvedOvertimeMinutes).toBe(0);

    const missingOut = calculateEmployeeShiftSummary({
      attendanceDate: "2026-05-10",
      shift: overnightShift,
      policy,
      events: [
        { id: "5", eventType: "CHECK_IN", occurredAt: "2026-05-10T20:00:00.000Z", source: "SELF_PORTAL" },
      ],
    });
    expect(missingOut.status).toBe("INCOMPLETE_CHECK_OUT");
    expect(missingOut.isIncompleteCheckout).toBe(true);
    expect(missingOut.lastCheckOutAt).toBeNull();
  });

  it("verifies expiring signed QR challenges across tenants, simulated device checks, CSV/XLSX formula protection, PDF & BullMQ payloads", async () => {
    const schoolA = randomUUID();
    const schoolB = randomUUID();
    const secret = "phase20-test-qr-hmac-secret-key-01";
    const challenge = createSignedQrChallenge({
      schoolId: schoolA,
      branchId: randomUUID(),
      sessionId: randomUUID(),
      targetKind: "EMPLOYEE",
      ttlSeconds: 120,
      signingSecret: secret,
    });

    const valid = verifySignedQrChallenge({ token: challenge.token, expectedSchoolId: schoolA, signingSecret: secret });
    expect(valid.valid).toBe(true);

    const wrongSchool = verifySignedQrChallenge({ token: challenge.token, expectedSchoolId: schoolB, signingSecret: secret });
    expect(wrongSchool.valid).toBe(false);

    const expired = verifySignedQrChallenge({
      token: challenge.token,
      expectedSchoolId: schoolA,
      signingSecret: secret,
      nowUnix: Math.floor(Date.now() / 1000) + 500,
    });
    expect(expired.valid).toBe(false);

    const devAdapter = new SimulatedDevAttendanceDeviceAdapter("SIM-TERM-01");
    const verifiedDev = await devAdapter.verifyEvent({
      deviceCode: "SIM-TERM-01",
      sourceEventId: "evt-1001",
      employeeCode: "TCH-001",
      eventType: "CHECK_IN",
      deviceRecordedAt: "2026-05-10T08:01:00.000Z",
    });
    expect(verifiedDev.isSimulated).toBe(true);

    expect(serializeAttendanceExportCsv(["col"], [["=CMD()"]])).toContain("'=CMD()");
    expect(parseXlsxBuffer(buildAttendanceImportTemplateFile("EMPLOYEE_DAILY", "xlsx")).rows).toHaveLength(1);
    expect(parseCsvTable(buildAttendanceImportTemplateFile("STUDENT_DAILY", "csv").toString("utf8")).rows).toHaveLength(2);

    const pdf = await generateAttendancePdf({
      schoolName: "Sunrise Public School",
      branchName: "Main Campus",
      sessionOrPeriodLabel: "May 2026",
      reportTitle: "Employee Register",
      reportKind: "EMPLOYEE_REGISTER",
      policySummary: "Standard Shift Policy v1",
      reportStatus: "FINALIZED",
      generatedAt: "2026-05-31T18:00:00Z",
      rows: [
        {
          identifierCode: "TCH-001",
          displayName: "Meera Kulkarni",
          dateOrPeriodLabel: "2026-05",
          statusLabel: "FINALIZED",
          metricsSummary: "21 Present / 1 Leave",
        },
      ],
    });
    expect(pdf.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    expect(ATTENDANCE_QUEUE_NAME).toBe("arclivo-attendance");
    expect(() => attendanceJobPayloadSchema.parse({ schoolId: schoolA, medicalNotes: "secret" })).toThrow();
    const jobRes = await executeAttendanceBackgroundJob("leave.calculate-accrual", { schoolId: schoolA });
    expect(jobRes.status).toBe("DEFERRED_TO_APP_SERVICE");
  });

  it("computes integer-hundredths leave durations, prorated accruals, and enforces leave transition & self-approval guards", () => {
    const duration = calculateLeaveDaysBreakdown({
      startDate: "2026-05-04", // Mon
      endDate: "2026-05-08", // Fri
      unitDuration: "FULL_DAY",
      workingWeekdays: [1, 2, 3, 4, 5],
      holidayDates: ["2026-05-06"], // Wed holiday
      countNonWorkingDays: false,
    });
    expect(duration.workingDaysCount).toBe(4);
    expect(duration.holidaysExcludedCount).toBe(1);
    expect(duration.calculatedDaysHundredths).toBe(400);

    const halfDay = calculateLeaveDaysBreakdown({
      startDate: "2026-05-04",
      endDate: "2026-05-04",
      unitDuration: "FIRST_HALF",
      workingWeekdays: [1, 2, 3, 4, 5],
      holidayDates: [],
      countNonWorkingDays: false,
    });
    expect(halfDay.calculatedDaysHundredths).toBe(50);

    expect(
      computeAvailableLeaveHundredths({
        openingHundredths: 1200,
        accruedHundredths: 200,
        usedHundredths: 300,
        pendingReservedHundredths: 100,
        carryForwardHundredths: 0,
        expiredHundredths: 0,
        adjustedHundredths: 0,
      }),
    ).toBe(1000); // 10.00 days remaining

    expect(
      calculateProratedAccrualHundredths({
        annualEntitlementHundredths: 1200,
        accrualFrequency: "MONTHLY",
        joiningDate: "2026-05-20",
        cycleYear: 2026,
        prorateOnJoin: true,
      }),
    ).toBe(50);

    expect(() => assertValidLeaveTransition("REJECTED", "APPROVED")).toThrow();
    expect(() =>
      assertSeparationOfDutiesApproval({
        applicantUserId: "u-1",
        approverUserId: "u-1",
        allowSelfApproval: false,
      }),
    ).toThrow();
  });
});
