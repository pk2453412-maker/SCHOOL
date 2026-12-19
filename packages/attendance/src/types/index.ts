export type AttendancePolicyTarget =
  "SCHOOL" | "BRANCH" | "GRADE_LEVEL" | "EMPLOYEE_CATEGORY" | "DEPARTMENT" | "SHIFT";

export type AttendanceRecordingMethod =
  "DAILY_ONLY" | "PERIOD_ONLY" | "DAILY_AND_PERIOD" | "POLICY_DERIVED_FROM_PERIODS";

export type StudentAttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED";

export type EmployeeAttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "PAID_LEAVE"
  | "UNPAID_LEAVE"
  | "HOLIDAY"
  | "WEEKLY_OFF"
  | "ON_DUTY"
  | "INCOMPLETE_CHECK_OUT"
  | "NOT_REQUIRED";

export type EmployeePunchEventType = "CHECK_IN" | "CHECK_OUT" | "BREAK_START" | "BREAK_END";

export type AttendanceEventSource =
  | "MANUAL_TEACHER"
  | "MANUAL_HR"
  | "SELF_PORTAL"
  | "QR_CHALLENGE"
  | "DEVICE_ADAPTER"
  | "SIMULATED_DEVICE"
  | "OFFLINE_SYNC"
  | "LEAVE_RECONCILIATION";

export type AttendanceSubmissionState =
  "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "FINALIZED" | "LOCKED" | "REOPENED";

export type AttendanceCorrectionStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface AttendancePolicyConfig {
  id: string | null;
  name?: string;
  recordingMethod: AttendanceRecordingMethod;
  lateThresholdMinutes: number;
  earlyDepartureThresholdMinutes: number;
  minWorkingMinutes: number;
  halfDayThresholdMinutes: number;
  gracePeriodMinutes: number;
  correctionWindowDays: number;
  submissionDeadlineTime?: string;
  presentWeightForLateHundredths: number;
  halfDayWeightHundredths: number;
  countApprovedLeaveAsPresent: boolean;
  countExcusedAsPresent: boolean;
  lowAttendanceAlertPercent: number;
  overtimeEligible: boolean;
}

export interface StudentAttendanceRecordForCalc {
  attendanceDate: string;
  status: StudentAttendanceStatus;
}

export type StudentPercentageResult =
  | {
      status: "AVAILABLE";
      eligibleDays: number;
      markedDays: number;
      unmarkedDays: number;
      presentEquivalentHundredths: number;
      percentage: number;
      completenessPercent: number;
      isProvisional: boolean;
    }
  | {
      status: "UNAVAILABLE";
      reason: string;
      eligibleDays: number;
      unmarkedDays: number;
    };

export interface ShiftScheduleRule {
  workShiftId?: string | null;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  isOvernight: boolean;
  breakMinutes: number;
  graceMinutes: number;
  workingWeekdays?: number[];
}

export interface RawEmployeePunch {
  id: string;
  eventType: EmployeePunchEventType;
  occurredAt: string; // ISO UTC timestamp
  source: AttendanceEventSource;
}

export interface CalculatedEmployeeShiftResult {
  attendanceDate: string;
  status: EmployeeAttendanceStatus;
  firstCheckInAt: string | null;
  lastCheckOutAt: string | null;
  scheduledMinutes: number;
  workedMinutes: number;
  breakMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  extraMinutesRecorded: number;
  approvedOvertimeMinutes: number;
  isIncompleteCheckout: boolean;
}

export interface PayrollAttendanceSummaryRecord {
  employeeId: string;
  lockPeriodId: string;
  branchId: string;
  yearMonth: string;
  scheduledWorkingDays: number;
  presentDaysHundredths: number;
  paidLeaveHundredths: number;
  unpaidLeaveHundredths: number;
  halfDaysHundredths: number;
  weeklyOffDays: number;
  holidayDays: number;
  approvedOvertimeMinutes: number;
  unresolvedExceptionsCount: number;
  snapshotVersion: number;
  snapshotHash: string;
  lockStatus: AttendanceSubmissionState;
}

export interface VerifiedDeviceEvent {
  verified: boolean;
  deviceCode: string;
  sourceEventId: string;
  employeeCode?: string;
  eventType: EmployeePunchEventType;
  deviceRecordedAt: string;
  isSimulated: boolean;
}

export interface NormalizedAttendanceEvent {
  employeeCode: string;
  eventType: EmployeePunchEventType;
  occurredAt: string;
  source: AttendanceEventSource;
  sourceEventId: string;
}

export interface DeviceHealthStatus {
  deviceCode: string;
  healthy: boolean;
  isSimulated: boolean;
  message: string;
  checkedAt: string;
}

export interface AttendanceDeviceAdapter {
  verifyEvent(input: unknown): Promise<VerifiedDeviceEvent>;
  normalizeEvent(input: unknown): NormalizedAttendanceEvent;
  getHealthStatus(): Promise<DeviceHealthStatus>;
}
