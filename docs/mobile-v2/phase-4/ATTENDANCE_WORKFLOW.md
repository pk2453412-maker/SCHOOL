# Attendance Workflow — Phase 4

**Screen:** `/(student)/attendance` (StudentAttendanceScreen)
**Data Source:** `useStudentAttendance(yearMonth, academicSessionId)` → `GET /api/v1/school/self-service/student/attendance`
**Correction Endpoint:** `POST /api/v1/school/self-service/student/attendance/correction`

## Attendance Metrics

From `StudentAttendanceResponse`:
- overall: percentage, recordedDays, presentDays, absentDays, leaveDays, lateDays, halfDays, unmarkedDays
- todayStatus, todayDate
- policyName, correctionWindowDays, canStudentApplyLeave

### Status Tone Mapping
| Status | Tone | Color |
|--------|------|-------|
| PRESENT | success | Green |
| ABSENT, REJECTED | error | Red |
| LATE, HALF_DAY, PENDING | warning | Amber |
| EXCUSED_LEAVE, HOLIDAY, APPROVED | info | Blue |
| default | neutral | Gray |

### Important Rule
- Unmarked attendance is NOT treated as absence — shown separately as "Not Marked"

## Monthly Calendar (`StudentAttendanceCalendar`)

- Month navigation: previous/next month buttons
- Weekday headers: S, M, T, W, T, F, S
- Day cells with status codes:
  - P — Present (green bg)
  - A — Absent (red bg)
  - LT — Late (amber bg)
  - L — Leave (blue bg)
  - HD — Half Day (amber bg)
  - H — Holiday (indigo bg)
  - W — Weekend (muted bg)
  - — — Not Marked (transparent)
- Text + color indicators (not color-only)
- Legend at bottom with all status codes
- Tap day → view day details

## Day Details

- Date, status, holiday title, late minutes, remarks
- Correction request button (when canRequestCorrection and not archived)

## Correction Requests

Bottom sheet with:
- Current status display
- Requested status selection: PRESENT, LATE, HALF_DAY, EXCUSED_LEAVE
- Reason text input (min 5 chars)
- Submit → POST to attendance correction endpoint
- Success: toast notification, query invalidation

## Correction Request History

List of previous requests with:
- Date, requested status, reason, review notes
- Status tone: resolved (success), rejected (error), pending (warning)

## Leave Requests

Section showing:
- Leave type, start date, end date, reason, status
- "New request" action → shared `/(shared)/requests` screen
- Gated by `canStudentApplyLeave` or `caps.canApplyStudentLeave`
- If not allowed: notice that leave applications go through parent/guardian under safeguarding policy

## Archived Sessions

- Session selector shows archived sessions with "(Archived records)" label
- Read-only banner for archived data
- No correction requests on archived sessions

## Verification

- Actual backend attendance calculations used
- Unmarked days shown separately, not counted as absence
- Correction requests validated by backend
- Students cannot directly edit official attendance records