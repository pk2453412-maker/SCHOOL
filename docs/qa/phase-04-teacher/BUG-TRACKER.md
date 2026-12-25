# Teacher Portal bug tracker

Findings are based on checked-in source and focused regression tests. A bug is marked retested only after the relevant automated check passes. Database workflows and authenticated browser/device behavior remain separate evidence requirements.

| ID | Priority | Confirmed problem | Root cause | Fix | Retest |
| --- | --- | --- | --- | --- | --- |
| TCH-001 | P1 | After the final scheduled class, the dashboard could show the first already-finished class as “Next Class”. | The selector fell back to `todayPeriods[0]` when no future period existed. | Added a pure current/next selector; it returns null after all periods and renders current and next as separate cards on web and Android. | PASS: helper and mobile dashboard regression tests, full suites and both typechecks. |
| TCH-002 | P2 | Pending marks could include another teacher’s work and another section’s submissions. | Dashboard count filtered only on school/class/subject and omitted assigned employee and section scope. | Count now requires the linked employee, active workspace academic session, and each teacher assignment’s class/subject/section scope. | PASS: helper regression and TypeScript; live DB count comparison BLOCKED. |
| TCH-003 | P2 | Single-branch Teacher dashboard summaries could include assignment, timetable, substitute, or attendance data from another branch. | Several dashboard queries omitted the selected branch context. | Added selected-branch filters to assignments, sections, timetables, substitutions, attendance drafts and branch-specific/school-wide holiday handling. | PASS: TypeScript and full suites; DB-backed cross-branch comparison BLOCKED. |

No other issue is marked confirmed solely from source inventory or missing runtime access.
