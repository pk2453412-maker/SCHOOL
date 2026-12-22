# 06 — Financial Accuracy & Hermes BigInt Reconciliation (Phase 02)

## Authoritative Server Calculation
All School Owner financial aggregates come directly from `getFinanceDashboardSummary()` (`apps/web/src/server/finance/fees.service.ts:1869-2049`), `getTrialBalanceAndStatements()` / `getCashbookAndBankbook()` (`apps/web/src/server/finance/accounting.service.ts`), and `getOutstandingFeesAndAging()`. Mobile performs **zero** independent fee/ledger/P&L calculations.

## Minor-Unit BigInt Formatting (Hermes-Safe)
- `formatOwnerMoney()` delegates to `formatMinorMoney()` (`apps/mobile/src/features/accountant/accountant-api.ts`), which uses pure string digit grouping (`formatWholeDigits()`) instead of passing `bigint` to `Intl.NumberFormat.format()`. This prevents the Android Hermes `TypeError: Cannot convert BigInt to number` crash previously observed on `Medium_Phone_API_37.0:5554`.
- Privacy masking mode (`hideFinancials` in `useOwnerUiStore`) masks INR amounts as `₹•••••` (and other currencies as `<CURRENCY> •••••`) and masks `collectionPercentage` as `••%` consistently across `/(owner)` Home and `/(owner)/finance`.

## Safe Division & Multi-Branch Rollup Check
- `computeSafePctChange(current, previous)` returns `null` when `previous <= 0` or non-finite, avoiding `NaN`/`Infinity`.
- Deterministic unit test (`tests/phase02-school-owner.test.tsx`) asserts:
  - `12_000_000n + 8_000_000n + 5_000_000n = 25_000_000n` → `₹2,50,000`
  - Hidden mode → `₹•••••`
  - `computeSafePctChange(250000, 0) === null`
  - `computeSafePctChange(250000, 200000) === 25`

## Statements Tab Alignment
When `GET /api/v1/school/finance/reports` returns nested `statements`/`cashAndBank` structures without flat `totals`, `app/(owner)/finance.tsx` cleanly falls back to the authoritative `schoolIncomeMinor`, `schoolExpensesMinor`, `netSurplusOrDeficitMinor`, `cashBalanceMinor`, and `bankBalanceMinor` returned by `GET /api/v1/school/finance/dashboard`.

## Live Database Reconciliation Status
Live DB reconciliation against PostgreSQL was **not executed** in this session because Docker Desktop engine was offline.
