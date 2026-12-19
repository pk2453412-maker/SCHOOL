# Accountant workspace

## Existing connected surfaces

- `app/(leadership)/finance/index.tsx`: dashboard from `GET /api/v1/school/finance/dashboard` and outstanding fees.
- `app/(leadership)/finance/collect.tsx`: student search, fee account, invoice selection, payment review and idempotent `POST /api/v1/school/fees/payments`.
- `app/(leadership)/finance/ledger/[studentId].tsx`: student fee ledger and receipts.
- `app/(leadership)/finance/expenses.tsx`: expense list/create.
- New `app/(leadership)/finance/reports.tsx`: `GET /api/v1/school/finance/reports` and outstanding list.

## New in Phase 6

Finance reports route accepts `school.finance.reports.view` or `school.analytics.finance.view` (or general finance-dashboard capability) and is reachable from Admin More.

## Limitations

Refund workflow screens, invoice/receipt management detail screens, and connected sandbox fee collection were not completed/executed in this run. No real payment or refund was initiated.
