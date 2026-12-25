# Phase 17 — Cashier Portal UI & UX Audit

**Scope:** Website Cashier Desk (`apps/web/src/features/finance/*`), PWA Web Shell, and Android Native Cashier Screens (`apps/mobile/app/(accountant)/*` & `apps/mobile/app/(leadership)/finance/*`).

---

## 1. Audited Interface Improvements

### Website (`apps/web/src/features/finance/FeeManagementComponents.tsx` & `FinancePortalSections.tsx`)
1. **Student Lookup & Contextual Header Refresh:**
   - `FeeCollectionDesk` fetches matching students via `/api/v1/school/students?search=...&pageSize=12` and triggers a clean reset/reload of `/api/v1/school/fees/students/[id]/ledger` whenever a different student is chosen.
   - Prevents stale fee rows from remaining visible when switching students.
2. **Action Clarity & Payment Separation:**
   - `Collect Payment` button opens `FeeCollectionDialog` with full student invoice list and decimal amount inputs.
   - Latest verified payment displays `ReceiptPreview` with explicit **`Print A4 PDF`** and **`Print 80mm Receipt`** triggers pointing to `/api/v1/school/fees/receipts/${receipt.id}/pdf`.
   - Unverified (`PENDING_VERIFICATION`) UPI, Bank Transfer, and Cheque entries display an inline **`Verify & Issue Receipt`** action button that calls `POST /api/v1/school/fees/payments/${id}/verify` and immediately refreshes the ledger so pending transactions are clearly visually separated from cleared receipts.
3. **Responsive Layout:**
   - Uses responsive flex/grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`, overflow-safe tables/cards) matching existing Arclivo portal Tailwind tokens. Live viewport screenshot verification at desktop/tablet/mobile widths in Chromium is **NOT TESTED / BLOCKED** due to DB unavailability.

### Android App (`apps/mobile`)
1. **Mobile Fee Collection (`apps/mobile/app/(leadership)/finance/collect.tsx`):**
   - Clean step progression: Search Student -> Selected Student Card (`Change` button) -> Optional Invoice Tap Selection (`Selected` green pill vs `warning` pill) -> `Amount *` (`decimal-pad` numeric keyboard) -> Payment Mode chips (`CASH`, `UPI`, `BANK TRANSFER`, `CHEQUE`, `CARD`) -> Conditional `Cheque Number *` & `Issuing Bank *` fields -> Confirmation modal (`Confirm Fee Collection`).
   - Explicit notice for non-cash payments: *"Non-cash transfers (UPI, Bank Transfer, Cheque) are recorded as PENDING_VERIFICATION until funds are verified."*
   - Post-success card shows Receipt # / Payment Recorded status plus **`Download / Print Receipt PDF`** action opening the authenticated receipt PDF route.
2. **Reconciliation (`apps/mobile/app/(accountant)/reconciliation.tsx`):**
   - Top 2-column summary KPIs (`Cash Balance` + `Bank Balance`), followed by **Cash Drawer Sessions** (register name, session status, opening vs expected closing minor, highlighted `VARIANCE` status pill when `requiresVarianceReview` is true) and **Bank Accounts & Bankbooks**.
3. **Accessibility & Touch Targets:**
   - All buttons, `FilterChip`, `ListRow`, and `TextInputField` controls use `@/design-system` primitives tested by `tests/mobile-design-system-a11y.test.tsx` (minimum 44pt/48dp targets, bilingual English/Hindi localization, reduced-motion support: 5/5 tests PASS).
   - Physical Android device / emulator runtime visual check & keyboard avoidance check: **NOT TESTED / BLOCKED** (`adb`/emulator absent).
