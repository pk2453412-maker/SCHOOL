# Mobile App 2.0 — Phase 6 execution checkpoint

## Implemented and exercised

- The 26 known school role profiles map to five mobile workspace families. The generated route inventory contains 111 screens, 11 of them dynamic.
- Admin and Principal guards deny unknown routes. Employees use the shared Campus Operations stack, with the selected desk constrained to their available permissions.
- The operations desk supports Library catalogue search, barcode return with a copy condition, scoped visitor check-in and check-out, inventory quantities with item names, and retryable error states on Library, Transport, Hostel and Inventory requests.
- Employee attendance reads nested monthly records. The new Workforce reports screen uses the existing authorized HR reporting service.
- Phase 5 fixes made during this run cover Parent attendance, homework, documents and results, published report cards, and Teacher attendance submission.
- The isolated QA setup applied 70 migrations and verified the restricted database login, Redis database 15, storage and browser launch. It seeds 19 fictional accounts through `pnpm qa:mobile:seed`. The integration runner verifies the local web server before using connected fixtures.

## Verification history

- The first authenticated run verified all nine original logins and dashboards, plus Parent attendance and homework. It exposed a Parent results authorization issue, a missing QA branch assignment for Reception, and a database connection error during School Admin logout.
- The broad database suite reported 39 passed, 5 failed and 21 skipped. Its failures include timeouts and a distribution test requiring a differently named fixture database. Evidence is in `artifacts/qa/runs/qa-20261218203940-c05f249c`.
- Use `pnpm qa:mobile:integration` for connected checks. The runner supports persona arguments and stores sanitized results in `artifacts/qa/mobile-v2-phase5-6`.
- See the [feature coverage matrix](MOBILE_FEATURE_COVERAGE_MATRIX.md) for workflows still open and the exact startup steps.

## Remaining work

Finish departmental workflows, connected regressions, secure test delivery/payment adapters, and native hardware verification against the acceptance criteria. The Phase 6 readiness verdict stays PARTIAL while those criteria are open.
