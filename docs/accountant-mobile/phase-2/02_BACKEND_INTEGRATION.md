# 02 — Phase 2 Backend Integration & Financial Workflows

## New Phase 2 Mobile Financial Write Workflows Added
- **Record Non-Fee Income** (`apps/mobile/app/(accountant)/add-income.tsx` → `POST /api/v1/school/finance/income`) using live Chart of Accounts `INCOME` & `ASSET` deposit ledgers.
- **Fee Refunds & Payment Reversals** (`apps/mobile/app/(accountant)/refunds.tsx` → `POST /api/v1/school/fees/refunds` and `POST /api/v1/school/fees/payments/[id]/reverse`) with mandatory UUID, exact BigInt amount, audit reason, and `ConfirmationDialog`.
- **Manual Double-Entry Journal Vouchers** (`apps/mobile/app/(accountant)/journal-create.tsx` → `POST /api/v1/school/accounting/journals`) with live exact BigInt `BALANCED` / `UNBALANCED` verification, plus one-tap **Post Journal** (`POST /api/v1/school/accounting/journals/[id]/post`) inside `accounts.tsx`.
- **Cross-Screen Cache Synchronization**: Updated `apps/mobile/app/(leadership)/finance/collect.tsx` to invoke `invalidateAccountant(queryClient)` after every payment so Dashboard, Fees, Reports, Reconciliation, and Journals stay consistent.
- **Exact BigInt Arithmetic**: Added `parseDecimalToMinorBigInt` and `validateBalancedJournal` in `accountant-api.ts`.
