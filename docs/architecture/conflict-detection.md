# Authoritative Conflict Detection (`validateTimetableVersion`)

All manual edits, generated solutions, and publication gates pass through the single shared `validateTimetableVersion` validator:

- **Interval-Based Wall-Clock Validation**: Evaluates `[startMinute, endMinute]` intervals and `[effectiveFrom, effectiveTo]` ISO date ranges rather than period order integers, catching real collisions across multi-branch staggered shifts.
- **Hard Conflict Categories**:
  - `TEACHER_OVERLAP`, `STUDENT_GROUP_OVERLAP` (including cross-section `TeachingGroup` cohorts), `ROOM_OVERLAP`
  - `TEACHER_UNAVAILABLE`, `ROOM_UNAVAILABLE`, `INVALID_PERIOD` (teaching placed inside break/assembly)
  - `ROOM_CAPACITY_EXCEEDED`, `INVALID_ROOM_TYPE`, `WORKLOAD_EXCEEDED` (contractual/daily/consecutive)
  - `MISSING_REQUIRED_PERIODS`, `INVALID_SUBJECT_ASSIGNMENT`, `CROSS_BRANCH_TRAVEL_CONFLICT`, `LOCKED_ENTRY_CONFLICT`
- **Soft Preferences**: Evaluates teacher `PREFERRED` period windows and weekly preferred limits into `softScore`.
