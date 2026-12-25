# Phase 17 — Receipt Generation, QR & Print Tests

**Modules Inspected & Modified:**
- `packages/finance/src/receipts/index.ts` (`buildFeeReceiptSnapshot`, `createReceiptQrPayload`, `verifyReceiptQrSignature`, `renderFeeReceiptPdfBuffer`)
- `apps/web/src/server/finance/fees.service.ts` (`collectStudentFeePayment`, `verifyClaimedPayment`, `getReceiptAndDownloadPdf`)
- `apps/web/src/app/api/v1/school/fees/receipts/[id]/pdf/route.ts`
- `apps/web/src/features/finance/FeeManagementComponents.tsx` (`ReceiptPreview`, `FeeCollectionDesk`)
- `apps/mobile/app/(leadership)/finance/collect.tsx` (`Download / Print Receipt PDF` button)

---

## Executed & Inspected Receipt Verification Cases

| Case ID | Scenario | Expected Behavior | Evidence / Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **RCPT-01** | Instant Cash receipt snapshot + PDF (`A4` & `COMPACT_80MM`) | Sequential `REC-` number stored with full student, fee item, remaining balance, HMAC-SHA256 QR payload, and private file storage key; both A4 and 80mm downloads begin with `%PDF` | Verified in `tests/phase21/phase17-cashier-backend.test.ts`: both `getReceiptAndDownloadPdf(id, "A4")` and `getReceiptAndDownloadPdf(id, "COMPACT_80MM")` start with `%PDF` | **PASS** |
| **RCPT-02** | Pending UPI / Cheque receipt suppression | `PENDING_VERIFICATION` collection MUST NOT generate a paid receipt (`receipt === null`) | Verified in `tests/phase21/phase17-cashier-backend.test.ts` (`pendingUpi.receipt === null`) | **PASS** |
| **RCPT-03** | Receipt snapshot, PDF & QR on UPI / Cheque verification | Calling `verifyClaimedPayment` generates full `buildFeeReceiptSnapshot`, A4 PDF (`saveFinancePrivateFile`), SHA-256 `verificationCodeHash`, and HMAC-verifiable `qrPayload` (fixing P17-BUG-03) | Verified in `tests/phase21/phase17-cashier-backend.test.ts`: `verifyReceiptQrSignature` returns `true` and `COMPACT_80MM` PDF returns `%PDF` | **PASS** |
| **RCPT-04** | Web Receipt Preview links & Thermal trigger | `ReceiptPreview` displays `Print A4 PDF` and `Print 80mm Receipt` targeting `/api/v1/school/fees/receipts/[id]/pdf` | Verified in `tests/qa/phase17-cashier-web.test.tsx` (`FeeCollectionDesk` renders `REC-001` preview actions) | **PASS** |
| **RCPT-05** | Mobile post-payment receipt PDF button | `CollectFeeScreen` renders `Download / Print Receipt PDF` linking to `/api/v1/school/fees/receipts/[id]/pdf` when `receiptInfo.receipt` exists | Compiled in `@arclivo/mobile typecheck` (exit 0); live device PDF viewer launch **BLOCKED** | **PARTIALLY VERIFIED** |
| **RCPT-06** | Physical thermal printer alignment & reprint counter persistence | Live printer hardware output & PostgreSQL `reprintCount` increment | Physical thermal printer unavailable; PostgreSQL unavailable | **BLOCKED / NOT TESTED** |
