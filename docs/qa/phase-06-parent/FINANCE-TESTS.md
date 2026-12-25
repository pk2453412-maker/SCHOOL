# Parent finance tests

## Fixes and automated evidence

- Fee ledger child selection now synchronizes with the shared Parent portal child context.
- ParentFinanceCenter tests verify selected-child ledger loading, draft-invoice hiding, verified receipt links, shared child selection, fee-permission selection and rejection of a delayed old-child ledger response. All 4 tests passed.
- Android Parent tests verify fee permission is enforced before any request and the dashboard displays authoritative ledger fields from its backend response.
- Parent dashboard fee-ledger failure is now reported as unavailable instead of a fabricated zero balance.
- The Parent mobile workflow suite passed 8/8 tests. The focused Parent web suite initially passed 18/18 tests; after the added child-context regressions, the finance test file passed 4/4.

## Not verified

Balance totals, installments, concessions, refunds, family combined balance, rounding and invoice/payment reconciliation were not compared against isolated PostgreSQL records. No actual gateway or refund was executed. Fee and payment status on authenticated website/PWA/Android are not runtime-verified.

Full financial correctness remains blocked by the unavailable isolated PostgreSQL test database and payment sandbox credentials.
