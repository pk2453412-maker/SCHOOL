# Transport attendance tests

Driver attendance UI/API and trip passenger events were discovered. Employee daily attendance and approved leave are used in Transport dashboard crew availability.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Crew attendance query | Restrict to employees visible in the branch-scoped crew list | PASS — query review |
| Approved leave in availability count | Exclude leave employees | PASS — helper regression |
| Student trip attendance/reconciliation | Match passenger event history | Safety guard tests PASS; real trip data NOT TESTED |
| Attendance export and payroll synchronization | Follow existing permissions and finance/HR ownership | NOT TESTED end to end |

No employee or student attendance record was edited.
