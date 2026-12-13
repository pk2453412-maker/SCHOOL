# Examination Scheduling Architecture

## Scope & Conflict Validation
- Uses wall-clock minutes (`startMinute`, `endMinute`) on actual UTC dates rather than period labels alone.
- `validateExamScheduleEntries` detects overlapping class papers, classroom/exam room overlaps, room capacity overflows, `AcademicHoliday` date collisions, and regular Phase 19 `TimetableEntry` clashes.
- `solveExaminationSchedule` offers a deterministic self-hosted solver reporting exact `SOLVED` or `INFEASIBLE` diagnostics without silently relaxing hard constraints.
- Published `ExaminationScheduleVersion` rows set `isImmutable = true`; schedule changes create new versions and notify affected users.
