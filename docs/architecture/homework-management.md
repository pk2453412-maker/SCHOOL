# Unified Homework & Digital Assignment Engine

Daily homework and advanced digital assignments share one unified engine (`lms_assignments` with `AssignmentType`: `HOMEWORK`, `WORKSHEET`, `PROJECT`, `PRACTICAL`, `ESSAY`, `RESEARCH`, `CLASSWORK`, `OTHER`).

## Lifecycle & Audience
- Explicit assignment audience rows (`lms_assignment_audiences`) target full classrooms, sections, teaching groups, or selected students, plus versioned snapshots (`lms_assignment_versions`) on authorized deadline extensions.
- Supports offline homework (`NONE`, `OFFLINE_APPROVED`) alongside digital submissions (`TEXT`, `PHOTO`, `PDF`, `DOCUMENT`, `MULTI_ATTACHMENT`).
