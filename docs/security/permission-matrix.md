# Permission Matrix and Verification State

`@arclivo/permissions` is the source of truth. The server must verify the active platform or school actor, scope, current membership, and resource assignment for every request. Navigation visibility is not authorization.

| Actor                  | Intended scope                                                 | Sensitive boundaries                                                                  | Verification state                                                         |
| ---------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Platform administrator | Explicit platform permission and active platform membership    | No school role grants platform access; cross-school reports remain bounded/read-only. | Unit coverage exists; live platform-session and endpoint matrix not run.   |
| School administrator   | Explicit school permission within active membership            | School-wide role administration requires school-wide authority.                       | Offline tests only; branch/resource matrix not complete.                   |
| Branch-scoped staff    | Assigned branch and permitted records                          | Must not read or mutate other branches or school-wide roles.                          | Runtime branch-boundary tests unavailable.                                 |
| Teacher                | Active teacher role and assigned class/subject                 | No unassigned class/subject access; approval separation remains enforced.             | Focused tests exist; complete API matrix not run.                          |
| Student                | Own active student link and permitted own records              | No sibling, guardian, staff, or other student data.                                   | Focused portal tests only; live API/RLS tests not run.                     |
| Guardian               | Active verified guardian relationship and per-domain flags     | Academic, attendance, fees, and documents are separate; documents default deny.       | Focused tests exist; live relationship revocation/RLS tests not run.       |
| Employee               | Active employee link and self-service scope                    | Salary/private data only where explicitly authorized; no coworker access.             | Focused UI/service tests only; live API/RLS tests not run.                 |
| Automation identity    | Revocable non-human identity with bounded scope                | No Super Admin identity or high-risk autonomous approvals.                            | Offline graph/identity tests exist; durable worker execution not verified. |
| Temporary support      | No access unless explicit audited time-limited workflow exists | Support access is not implicitly granted.                                             | No production workflow verification.                                       |

This is a required control map, not evidence that every endpoint passed. See [authorization rules](../../.github/copilot-instructions.md) and the [tenant isolation report](tenant-isolation-report.md).
