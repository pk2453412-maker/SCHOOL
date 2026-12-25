# Front Desk tests

| Check | Evidence | Result |
|---|---|---|
| Web front-office page contains visitor, appointment, pickup and lost-property sections | `FrontOfficePortal.tsx` source inspection | PARTIALLY VERIFIED |
| Route requires ready workspace and `visitors.view` | Updated server page; targeted ESLint | PASS (source/lint) |
| Android dashboard/loading/error and permission route | Phase 09 receptionist component tests | PASS (automated component tests) |
| Busy-desk quick action set from requested prompt | Only existing tabs/cards and actions enumerated; many are not implemented | PARTIALLY VERIFIED |
| Real record persistence/counts and stale-data behavior | Requires isolated PostgreSQL and authenticated session | BLOCKED |

No global search, recent calls, notices or pending-approval dashboard tiles were added because repository support was not found.

