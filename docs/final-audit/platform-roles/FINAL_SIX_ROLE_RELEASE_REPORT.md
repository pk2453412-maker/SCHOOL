# Final six-role release report

## Decision

Overall status PARTIAL. Release readiness NOT_READY.

Several high-impact local defects were repaired and the authorization regression, local runtime role properties, sales read services, full unit regression, and TypeScript checks passed. The audit did not complete the requested exhaustive browser, database-backed, responsive, and workflow verification. No role is marked production-ready.

## Role verdicts

| Role | Local identity | Workflow verdict | Readiness |
|---|---|---|---|
| Super Admin | PASS | PARTIAL, privileged workflows untested | NOT_READY |
| Platform Admin | PASS | PARTIAL, directory and operational retests pending | NOT_READY |
| Billing Manager | PASS | PARTIAL, financial workflows untested | NOT_READY |
| Sales Executive | PASS | PARTIAL, read services pass and write workflows untested | NOT_READY |
| Support Executive | PASS | BLOCKED for ticket workflows because ticket permissions remain planned | NOT_READY |
| Website Designer | PASS | PARTIAL, empty unassigned scope verified and editing workflows untested | NOT_READY |

## Role test counts

Counts include only checks run as the named demo role. Discovered but unvisited pages are listed separately in PAGE_TEST_MATRIX.md.

| Role | Pages | Features | Tests | Passed | Failed | Blocked | Bugs fixed affecting role |
|---|---:|---:|---:|---:|---:|---:|---|
| Super Admin | 0 | 0 | 1 | 1 | 0 | 0 | 1, shared permission-key authorization fix |
| Platform Admin | 0 | 0 | 1 | 1 | 0 | 0 | 1, shared permission-key authorization fix |
| Billing Manager | 0 | 0 | 1 | 1 | 0 | 0 | 1, shared permission-key authorization fix |
| Sales Executive | 0 | 3 read-service operations | 4 | 4 | 0 | 0 | 2, shared authorization fix and sales runtime grants |
| Support Executive | 0 | 0 | 2 | 1 | 0 | 1 | 1, shared permission-key authorization fix |
| Website Designer | 1 | 3 scope checks | 4 | 4 | 0 | 0 | 2, shared authorization fix and website null fallback |

## Platform-level verdicts

| Area | Verdict | Evidence |
|---|---|---|
| Authentication | PASS for six local demo sign-ins | Prior browser pass verified each profile role |
| Role permissions | PARTIAL | Exact permission-key bug fixed; focused and security tests pass |
| Tenant isolation | PARTIAL | Runtime role lacks BYPASSRLS; dedicated database tests skipped |
| Local database | PARTIAL | 51 migrations applied and schema up to date |
| APIs | PARTIAL | Website assignment scope and Sales Executive read services verified |
| Responsive UI | NOT_TESTED | No viewport screenshot evidence |
| Automated tests | PASS with skips | 431 workspace and 20 mobile tests passed; 30 DB-gated tests skipped |
| Lint | PARTIAL | Web lint passed with zero errors and 108 warnings. Full workspace lint was not rerun after removal of temporary audit files. |
| Production build | BLOCKED | Default attempt hit the 2 GB worker heap limit. The sequential retry failed in the Next webpack worker with `write UNKNOWN`. The isolated retry was interrupted after more than 20 minutes without stage progress. |
| Separate sales system scope protection | PASS for this audit | Only the Arclivo local CRM was inspected. The separate sales system was not accessed. |

The six demo passwords and TOTP secret are not copied into audit documentation. No production deployment, real payment, external provider operation, or production record access occurred.

The local dev-server retest also remains blocked. A fresh output directory produced only a not-found route manifest while platform requests timed out, so no new browser success is claimed for the affected admin routes.

See REMAINING_BLOCKERS.md before relying on this application beyond local testing.
