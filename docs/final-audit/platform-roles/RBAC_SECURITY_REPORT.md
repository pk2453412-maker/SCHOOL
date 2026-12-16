# RBAC and security report

## Confirmed issue and repair

The authorization evaluator accepted a grant with the correct PLATFORM scope even when its permission key did not match the requested operation. This could make a grant for website viewing authorize unrelated platform permissions. The evaluator now requires the exact requested key, an implemented permission definition, a matching scope, and the existing deny precedence.

Regression coverage includes a negative check showing that website viewing does not authorize designer assignment or sales lead viewing. The permission policy test file passed all 16 tests. The dedicated security suite passed 30 tests across 5 files.

## Role and scope evidence

- Six local demo identities signed in and had their profile role checked in an earlier browser pass.
- Website Designer has zero active website assignments. Its direct assign-designer permission check is denied, and its directory is empty.
- The runtime database login is not a superuser and does not have BYPASSRLS.
- Sales Executive lead and analytics reads succeed with an empty local dataset under the runtime login.
- Existing RLS policies were retained when the sales CRM grants were added.
- Planned permissions remain inactive.

## Not established

The 30 tenant and platform database tests that require dedicated test database URLs were skipped. This report does not establish production RLS behavior, exhaustive cross-role API authorization, session revocation, audit-log completeness, or production hardening. See REMAINING_BLOCKERS.md.

Security verdict PARTIAL. Production verdict NOT_READY.
