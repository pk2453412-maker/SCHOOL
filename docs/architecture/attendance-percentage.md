# Student Attendance Percentage Engine

- **Single Canonical Service**: `calculateStudentAttendancePercentage` in `@arclivo/attendance/students`.
- **Policy-Versioned Weights**: Resolves effective-dated `AttendancePolicy` weights (`presentWeightForLateHundredths`, `halfDayWeightHundredths`, `countApprovedLeaveAsPresent`, `countExcusedAsPresent`).
- **Strict Rules**:
  - Holidays (`NOT_REQUIRED`) are excluded cleanly from both numerator and denominator.
  - `NOT_MARKED` records are excluded from the denominator and tracked separately as `unmarkedDays`, setting `isProvisional = true` and `completenessPercent`.
  - Returns `{ status: "UNAVAILABLE" }` when zero marked days exist — never displaying misleading `0%` or `100%` placeholders.
