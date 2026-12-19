# Cross-role regression report

## Scope

Re-ran the complete mobile Vitest suite after the Phase 6 department changes.

## Result

- **22 test files passed, 94 tests passed, 0 failed.**
- No regressions in:
  - School discovery and authentication/session tests.
  - Student workspace/security/workflow tests.
  - Parent and Teacher workflow tests.
  - Admin/Principal route-policy and cache-isolation tests.
  - Offline sync/safe-cache tests.
  - White-label lock and design-system accessibility tests.
  - Existing operations inventory UI contract test.

## New coverage added

`apps/mobile/tests/mobile-phase6-departments.test.ts` verifies:

- HR, onboarding, recruitment, and payroll routes require their permission keys.
- Website Manager can open website but not HR/payroll/finance reports.
- Finance reports accept finance-report permission; admission enquiries stay separately scoped.
- Operational employees stay inside campus operations and cannot open admin departments.

## Limit

These are automated source/unit/render tests. Connected ERP regression against the isolated Sunrise QA database was not run in this workspace.
