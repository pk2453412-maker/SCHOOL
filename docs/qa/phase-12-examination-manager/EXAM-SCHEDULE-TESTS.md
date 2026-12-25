# Examination schedule tests

**Status: PARTIALLY VERIFIED**

Automated coverage exercises class overlap, room overlap, room capacity, holiday/window bounds, regular timetable blocks, auto-solver infeasibility and invigilator overlap/leave rules. Phase 12 regression tests additionally cover overlapping intervals with different start times, configured-window filtering, published timetable conflicts, subject/class matching and per-class/section capacity counts.

The service now checks other approved/published schedules when saving and publishing a timetable. These Prisma queries, concurrent publication races, school-local calendar behavior and UI rescheduling remain blocked by missing isolated PostgreSQL/browser runtime.
