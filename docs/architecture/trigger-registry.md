# Allowlisted ERP Trigger Registry

Only explicitly registered triggers in `ERP_TRIGGER_EVENT_REGISTRY` (21 events across Admissions, Students, Attendance, Finance, HRMS, Leave, Examinations, LMS, Library, Transport, Hostel, Inventory, Procurement, and Assets) or verified schedule/threshold triggers may start workflows.

## Domain Guards
- Attendance absence triggers fire only after confirmed finalized daily attendance (`isAttendanceFinalized === true`).
- Finance receipt triggers fire strictly after receipt verification (`isPaymentVerified === true`).
- Exam result triggers fire strictly on `RESULT_PUBLISHED` (`isResultPublished === true`).
- Generic database table triggers or unrestricted change-data-capture listeners are prohibited.
