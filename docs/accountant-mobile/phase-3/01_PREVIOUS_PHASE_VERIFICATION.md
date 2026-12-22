# 01 — Previous Phase Verification (Phase 1 & Phase 2)

**Audit Date:** 2026-12-21  
**Scope:** Accountant Mobile Workspace inside the existing shared school mobile app (`apps/mobile`) — NO separate Accountant APK.

## Verified Phase 1 & Phase 2 Assets
- **Dedicated route group:** `apps/mobile/app/(accountant)/` with 5 primary bottom tabs (`Home`, `Fees`, `Accounts`, `Reports`, `More`) and 7 hidden workflow screens (`add-expense`, `add-income`, `refunds`, `journal-create`, `reconciliation`, `budgets`, `procurement`).
- **Role routing & guard:** `isAccountantBootstrap()` in `apps/mobile/src/features/workspace/role-routes.ts`, `"ACCOUNTANT"` policy in `apps/mobile/src/navigation/route-policy.ts`, guard branch in `apps/mobile/src/navigation/guards.ts`, and `ACCOUNTANT` capability mapping in `apps/mobile/src/permissions/role-capabilities.ts`.
- **Reused finance routes:** `/(leadership)/finance/collect`, `/(leadership)/finance/ledger/[studentId]`, `/(leadership)/payroll`, and `/(shared)/scanner`.
- **Data layer:** `apps/mobile/src/features/accountant/accountant-api.ts` using `mobileApi`, TanStack Query with tenant/branch/epoch keys, exact `bigint` parsing/formatting, and `invalidateAccountant(qc)`.
- **Localization:** `apps/mobile/src/features/accountant/accountant-locale.ts` (`ACCOUNTANT_HINDI` + `useAccountantLocale()`).

## Phase 3 Defects Found & Repaired During Verification
1. **Floating-point arithmetic in fee collection (`collect.tsx`):** Switched `Number(amountDecimal)` / `amtNum.toFixed(2)` to exact BigInt `parseDecimalToMinorBigInt()` + `minorToDecimalString()` + `computeSingleInvoiceAllocationMinor()` (caps single-invoice allocation to `min(payment, invoiceOutstanding)`).
2. **Floating-point formatting & missing refund shortcut in Student Fee Ledger (`ledger/[studentId].tsx`):** Switched `Number(minor)/100` to exact `formatMinorMoney()`, localized labels with `useAccountantLocale()`, and added a direct **Refund** CTA passing `params: { paymentId: pay.id }` into `/(accountant)/refunds`.
3. **Pre-prefill support in Refunds (`refunds.tsx`):** Reads `useLocalSearchParams<{ paymentId?: string }>()` and localizes form labels/buttons/confirmation dialogs.
4. **QR lookup shortcut (`fees.tsx` + `scanner.tsx`):** Added `Scan QR` button on `Fees` header and `Open Fee Ledger` button on verified `STUDENT_ID` QR scan results when user has `canViewFinanceDashboard`.
5. **Pre-existing ESLint warning (`collect.tsx`):** Removed unused `AppText` import → ESLint now **0 errors, 0 warnings**.
6. **Hindi dictionary gaps (`accountant-locale.ts`, `add-income.tsx`, `journal-create.tsx`):** Added 42 missing Hindi UI translations across refund, income, journal, ledger, and fee collection screens.
7. **Component render test gap:** Added `apps/mobile/tests/accountant-workflows.test.tsx` (9 jsdom render tests covering tabs, Hindi tabs, RBAC redirect, Home KPIs, Fees structures switch, Journals Post action, Reports Trial Balance, More separation, and live BALANCED/UNBALANCED journal state).
