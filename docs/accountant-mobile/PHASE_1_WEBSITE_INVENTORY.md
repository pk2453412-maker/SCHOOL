# Accountant Website Portal Feature Inventory (Phase 1)

Companion copy at `docs/accountant-mobile/PHASE_1_WEBSITE_INVENTORY.md`.

## Website Routes Audited (`apps/web/src/app/(portal)/portal/`)
19 finance/accounts/operations directories discovered:
`accounts`, `assets`, `attendance-reports`, `billing`, `discounts`, `exam-reports`, `expenses`, `fee-collection`, `fee-structure`, `finance`, `financial-reports`, `hr`, `income`, `inventory`, `outstanding-fees`, `payroll`, `procurement`, `report-cards`, `reports`.

## Authoritative Backend APIs Audited (`apps/web/src/app/api/v1/school/`)
- **Fees (11)**: `assignments`, `invoices/generate`, `outstanding`, `payments`, `payments/[id]/reverse`, `payments/[id]/verify`, `receipts/[id]/pdf`, `refunds`, `refunds/[id]/approve`, `structures`, `students/[id]/ledger`
- **Finance (8)**: `bank-accounts` (POST), `budgets` (GET), `dashboard` (GET), `expenses` (GET/POST), `expenses/[id]/approve` (POST), `income` (POST), `reconciliation` (GET/POST), `reports` (GET)
- **Accounting (7)**: `accounts` (GET/POST), `financial-years` (GET/POST), `journals` (GET/POST), `journals/[id]/post`, `journals/[id]/reverse`, `ledger`, `trial-balance` (GET + `?export=CSV|XLSX|PDF`)
- **Payroll (10)**: `advances`, `payslips`, `periods`, `runs`, `runs/[id]/{approve,calculate,disburse,export,post}`, `statutory`
- **Procurement (7)**: `goods-receipts`, `purchase-orders` (POST), `purchase-returns` (+ decision), `quotations`, `requisitions` (GET/POST + decision)

## Existing Mobile Finance Screens Reused (`apps/mobile/app/(leadership)/`)
- `finance/index.tsx`, `finance/collect.tsx`, `finance/expenses.tsx`, `finance/reports.tsx`, `finance/ledger/[studentId].tsx`, `payroll.tsx`

## New Dedicated Accountant Mobile Screens (`apps/mobile/app/(accountant)/`)
`_layout.tsx` (5 tabs), `index.tsx`, `fees.tsx`, `accounts.tsx`, `reports.tsx`, `more.tsx`, `add-expense.tsx`, `reconciliation.tsx`, `budgets.tsx`, `procurement.tsx`.
