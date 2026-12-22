# 09 — Phase 2 Remaining Work (Accountant Mobile)

1. **Add Income Mobile Form**: Wire `POST /api/v1/school/finance/income` with income account & deposit account pickers.
2. **Camera Bill Attachments**: Add receipt/bill photo upload on `add-expense.tsx` reusing existing private storage adapter.
3. **Receipts PDF Preview & Print**: Wire `GET /api/v1/school/fees/receipts/[id]/pdf` into native share/print sheet.
4. **Refunds, Reversals & Concessions Screens**: Wire `POST /api/v1/school/fees/refunds`, `payments/[id]/reverse`, and concessions review workflow.
5. **Journal Voucher Creation & Posting**: Wire `POST /api/v1/school/accounting/journals` + `post` / `reverse` with strict debit=credit validation.
6. **Bank Statement Reconciliation Actions**: Wire statement upload & match confirmation UI (`POST /api/v1/school/finance/reconciliation`).
7. **Collection Trend Charts & FY / Branch Switcher**: Add date-range charts backed by real aggregates.
8. **Student ID QR Scanning**: Reuse existing scanner route to jump directly into student financial ledger.
9. **Android Emulator / iPhone Safari PWA Device Verification**: Capture live screenshots across 320px–430px, light/dark modes, and Hindi/English once RAM budget permits running emulator + server together.
