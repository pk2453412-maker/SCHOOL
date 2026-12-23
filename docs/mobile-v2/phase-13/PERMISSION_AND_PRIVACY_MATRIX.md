# Phase 13 Permission, Privacy & Confidentiality Matrix

- **Examination Controller Desk (`/(roles)/exams*`)**: Requires `(ADMIN || EMPLOYEE)` with `examinations.view` / `school.exams.view` (or Principal non-VP/non-Coordinator). Fail-closed for `STUDENT`, `PARENT`, `TEACHER`, and unpermitted employees.
- **Confidential Question Papers & Incidents**: Marked `confidential = true`; hidden from student, parent, and unpermitted teacher queries. Self-approval blocked for paper authors without school-wide override.
- **Result Approval & Publication Separation**: Calculation, verification/locking, approval, and publication execute as distinct steps gated by `checkResultPublicationReadiness`.
- **Offline Boundary**: Only `EXAM_ATTENDANCE_DRAFT`, `EXAM_MARKS_DRAFT`, `MARKS_ENTRY_DRAFT`, `TIMETABLE_PREP_DRAFT`, `ROOM_INSPECTION_NOTE`, `INVIGILATION_NOTE`, and `EXAM_INCIDENT_DRAFT` are permitted offline. Paper approvals, marks locks, and result releases fail closed offline.
- **Audit Logging**: All controller workspace mutations, replacements, and offline sync operations emit tenant-scoped audit & immutable event entries.
