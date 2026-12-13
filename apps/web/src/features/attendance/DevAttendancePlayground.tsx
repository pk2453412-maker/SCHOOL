"use client";

import { useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, NativeSelect } from "@arclivo/ui";
import { calculateStudentAttendancePercentage } from "@arclivo/attendance/students";
import { calculateEmployeeShiftSummary } from "@arclivo/attendance/employees";
import { calculateLeaveDaysBreakdown } from "@arclivo/leave/balances";
import { AttendanceDashboard } from "./AttendanceDashboard";
import { WorkingHoursSummary } from "./EmployeeAttendanceComponents";
import { LeaveBalanceCard } from "./LeaveManagementComponents";

const FICTIONAL_SCHOOLS = [
  {
    id: "aurora",
    name: "Aurora International School (IB/Global)",
    branchName: "North Wing Campus",
    studentPresentWeightLate: 100,
    shiftLabel: "Security Night Shift (20:00–08:00)",
    isOvernight: true,
    startMinute: 20 * 60,
    endMinute: 8 * 60,
    holidays: ["2026-05-14"],
  },
  {
    id: "pinecrest",
    name: "Pinecrest STEM Academy",
    branchName: "Engineering Block",
    studentPresentWeightLate: 75,
    shiftLabel: "Faculty Shift (08:00–14:30)",
    isOvernight: false,
    startMinute: 8 * 60,
    endMinute: 14 * 60 + 30,
    holidays: ["2026-05-15"],
  },
  {
    id: "stjudes",
    name: "St. Jude's High School",
    branchName: "Main Heritage Campus",
    studentPresentWeightLate: 100,
    shiftLabel: "Administration Shift (09:00–17:00)",
    isOvernight: false,
    startMinute: 9 * 60,
    endMinute: 17 * 60,
    holidays: [],
  },
];

export function DevAttendancePlayground() {
  const [schoolId, setSchoolId] = useState("aurora");
  const school = FICTIONAL_SCHOOLS.find((s) => s.id === schoolId) ?? FICTIONAL_SCHOOLS[0]!;

  const studentPct = calculateStudentAttendancePercentage(
    [
      { attendanceDate: "2026-05-01", status: "PRESENT" },
      { attendanceDate: "2026-05-02", status: "LATE" },
      { attendanceDate: "2026-05-03", status: "NOT_MARKED" },
      { attendanceDate: "2026-05-04", status: "NOT_REQUIRED" },
      { attendanceDate: "2026-05-05", status: "ABSENT" },
    ],
    {
      presentWeightForLateHundredths: school.studentPresentWeightLate,
      halfDayWeightHundredths: 50,
      countApprovedLeaveAsPresent: false,
      countExcusedAsPresent: true,
    },
  );

  const shiftResult = calculateEmployeeShiftSummary({
    attendanceDate: "2026-05-04",
    shift: {
      code: "PG-SHIFT",
      name: school.shiftLabel,
      startTime: `${String(Math.floor(school.startMinute / 60)).padStart(2, "0")}:${String(school.startMinute % 60).padStart(2, "0")}`,
      endTime: `${String(Math.floor(school.endMinute / 60)).padStart(2, "0")}:${String(school.endMinute % 60).padStart(2, "0")}`,
      startMinute: school.startMinute,
      endMinute: school.endMinute,
      isOvernight: school.isOvernight,
      breakMinutes: 30,
      graceMinutes: 10,
      workingWeekdays: [1, 2, 3, 4, 5],
    },
    policy: {
      lateThresholdMinutes: 15,
      earlyDepartureThresholdMinutes: 15,
      minWorkingMinutes: 240,
      halfDayThresholdMinutes: 180,
      gracePeriodMinutes: 10,
    },
    events: [
      {
        id: "dev-check-in",
        eventType: "CHECK_IN",
        occurredAt: school.isOvernight ? "2026-05-04T20:05:00.000Z" : "2026-05-04T08:15:00.000Z",
        source: "SIMULATED_DEVICE",
      },
      {
        id: "dev-check-out",
        eventType: "CHECK_OUT",
        occurredAt: school.isOvernight ? "2026-05-05T07:55:00.000Z" : "2026-05-04T14:40:00.000Z",
        source: "SIMULATED_DEVICE",
      },
    ],
  });

  const leaveBreakdown = calculateLeaveDaysBreakdown({
    startDate: "2026-05-11",
    endDate: "2026-05-15",
    unitDuration: "FULL_DAY",
    workingWeekdays: [1, 2, 3, 4, 5],
    holidayDates: school.holidays,
    countNonWorkingDays: false,
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">
            Fictional School Scenario Switcher (Simulated Dev Preview)
          </CardTitle>
          <Badge variant="outline">Development Only</Badge>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-xs">
          <NativeSelect
            aria-label="Select fictional school"
            value={schoolId}
            onChange={(e) => setSchoolId(e.target.value)}
          >
            {FICTIONAL_SCHOOLS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.branchName}
              </option>
            ))}
          </NativeSelect>
          <span>
            Sample Leave Window (May 11–15): {leaveBreakdown.workingDaysCount} working days,{" "}
            {leaveBreakdown.holidaysExcludedCount} holiday excluded
          </span>
        </CardContent>
      </Card>

      <AttendanceDashboard
        summary={{
          targetDate: "2026-05-05",
          studentAttendance: {
            totalRecords: 5,
            presentCount: 2,
            absentCount: 1,
            percentage: studentPct,
          },
          staffAttendance: {
            totalRecords: 18,
            presentCount: 16,
            incompleteCheckoutCount: 1,
            onLeaveCount: 1,
          },
          exceptions: { pendingCorrections: 2, pendingLeaveApprovals: 3, alertsQueuedToday: 1 },
          lockPeriods: [
            {
              id: "demo-lock",
              yearMonth: "2026-04",
              status: "FINALIZED",
              unresolvedExceptionsCount: 0,
            },
          ],
        }}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <WorkingHoursSummary
          scheduledMinutes={shiftResult.scheduledMinutes}
          workedMinutes={shiftResult.workedMinutes}
          breakMinutes={shiftResult.breakMinutes}
          lateMinutes={shiftResult.lateMinutes}
          earlyDepartureMinutes={shiftResult.earlyDepartureMinutes}
          approvedOvertimeMinutes={shiftResult.approvedOvertimeMinutes}
        />
        <LeaveBalanceCard
          leaveTypeCode="CL"
          leaveTypeName="Casual Leave (Hundredths Ledger)"
          isPaid={true}
          availableHundredths={850}
          usedHundredths={250}
          pendingReservedHundredths={100}
          accruedHundredths={1200}
        />
      </div>
    </div>
  );
}
