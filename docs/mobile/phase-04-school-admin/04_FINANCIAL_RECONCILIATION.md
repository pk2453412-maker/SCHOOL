# 04 — Financial Workflows & Reconciliation (Phase 04)

- **Bug fixed in Phase 04:** [finance/index.tsx](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/app/(leadership)/finance/index.tsx) previously called `formatCurrency(Number(val ?? 0) / 100, currency)`. Replaced with Hermes-safe `formatMinorMoney()` (pure string grouping, verified with a Vitest guard stubbing `Intl.NumberFormat.format` to throw on `bigint`), and added a direct button to `Financial Reports & Statements` (`/(leadership)/finance/reports`).
- Reuses existing backend-connected flows: Fee Collection (`/(leadership)/finance/collect`), Expenses (`/(leadership)/finance/expenses`), Student Ledger (`/(leadership)/finance/ledger/[studentId]`), and Financial Reports (`/(leadership)/finance/reports`).
- All official totals come exclusively from the server; mobile performs zero independent accounting math.
- **Live DB reconciliation status:** **NOT EXECUTED** in this session (Docker Desktop offline).
