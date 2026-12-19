# Role and Permission Matrix — Phase 5

The shared capability registry defines 26 school role keys. Mobile workspace routing exposes `PARENT`, `TEACHER`, and `CLASS_TEACHER` through the `TEACHER` workspace family; `MobileWorkspaceRole` also supports Student, Employee and Admin families. This report focuses on Parent and Teacher.

| Identity | Route-level policy | Record-level policy expected from backend | Local verification |
| --- | --- | --- | --- |
| Parent | `WorkspaceRouteGuard` requires `PARENT` in bootstrap roles | Verified guardian relationship; only linked child IDs; academic and fee access flags; published results only; school/tenant scope | Parent route guard behavior inherits shared tests; child picker test selects only supplied linked children. Live API denies/allow cases BLOCKED. |
| Teacher | `WorkspaceRouteGuard` requires `TEACHER` | Assigned class, section, subject, branch and active academic session; marks/attendance mutation permissions | Capability registry and shared route/RBAC tests pass. Live per-class API allow/deny tests BLOCKED. |
| Class Teacher | Maps to Teacher workspace with a narrower class-teacher capability definition | Homeroom section and assigned subjects only | Registry reviewed; no separate mobile route family or authenticated Class Teacher test account. |

The client guard is navigation defense, not a substitute for server authorization. No permissions were broadened. Tenant, branch, guardian ownership, field visibility, and mutation denial were not tested against a live QA database in this phase.
