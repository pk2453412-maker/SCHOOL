# Fee Management Architecture (Phase 21)

## 1. Configurable Fee Categories & Refund Policies

`FeeCategory` (`fee_categories`) classifies billable school fees with code, frequency (`MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `ANNUAL`, `ONE_TIME`, `CUSTOM`), optional/compulsory flags, grade scope, and general ledger account mapping:
- **Earned Fee Revenue** (e.g. Tuition, Annual, Computer, Exam, Activity fees) maps to `INCOME` accounts (such as `4010` Tuition Fee Income).
- **Refundable Deposits** (`isRefundable: true`, e.g. Caution / Security Deposit) set `refundPolicy: "REFUNDABLE_LIABILITY"` and map to a `LIABILITY` account (`2020` Student Refundable Deposits) rather than recognizing non-earned deposit cash as income.
- **Service Eligibility**: Optional fees (Transport, Hostel, Optional Activities, Security Deposit) are excluded from student invoicing unless explicitly opted in during assignment (`assertStudentCategoryEligibility` & `filterEligibleStructureItemsForStudent` in `packages/finance/src/policies/index.ts` and `apps/web/src/server/finance/fees.service.ts`).

## 2. Versioned Fee Structures & Installments

- `FeeStructure` + `FeeStructureVersion` + `FeeStructureItem` preserve point-in-time snapshots (`snapshotPayload`) bound to `AcademicSession`, `Branch`, optional `GradeLevel`, `AcademicClass`, `AcademicStream`, and `studentCategory`.
- Updating or creating a new structure version never alters previously issued `StudentFeeInvoice` rows.
- `FeeInstallmentPlan` and `FeeInstallment` split total structure amounts deterministically across `QUARTERLY`, `MONTHLY`, `HALF_YEARLY`, `ANNUAL`, `ONE_TIME`, or `CUSTOM` due schedules using `generateInstallmentSchedule` with remainder absorbed strictly on the final slice so installment sums reconcile 100% with zero rounding drift.

## 3. Assignments & Demand Invoice Engine

- `assignFeeStructureToStudents` (`apps/web/src/server/finance/fees.service.ts`) verifies active student enrollment in the target session, prevents duplicate assignments via unique `[schoolId, academicSessionId, studentId, structureId]` and idempotency keys, and records approved concessions.
- `generateFeeInvoicesForAssignments` respects `enrollmentDate` and `completionDate` (withdrawal date) so withdrawn or unenrolled students are skipped, uses `billingPeriodKey` idempotency keys (`schoolId_assignmentId_billingPeriodKey`) to prevent duplicate invoices, and posts balanced receivable entries to the General Ledger (`Debit: 1100 Student Fee Receivable`, `Credit: Income / Deposit Liability`, with approved discount offsets).
- Supported lifecycle statuses (`FeeInvoiceStatus`): `DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `CANCELLED`—derived from authoritative payment and credit allocations rather than arbitrary direct edits to outstanding totals.

## 4. Discounts, Scholarships, Late Fees & Aging

- `FeeDiscount` & `StudentFeeConcession`: Fixed or weighted percentage rules capped by `maximumMinor` (`calculateDiscount`), ensuring discounts never exceed eligible item amounts.
- `Scholarship` & `StudentScholarship`: Differentiates internal school concessions from externally funded scholarships (`externalFunding: true`), never misclassifying pledged external aid as received cash.
- `LateFeeRule` & `calculateLateFee`: Supports `FIXED`, `DAILY_FIXED`, or `PERCENTAGE` rules with configurable `gracePeriodDays` and `maxPenaltyMinor` caps.
- Outstanding aging (`getOutstandingFeesAndAging`) classifies issued overdue balances into `CURRENT`, `DAYS_1_30`, `DAYS_31_60`, `DAYS_61_90`, and `ABOVE_90` buckets; unissued future installments are never treated as overdue.

## 5. Receipts & QR Verification

- `FeeReceipt` reuses `@arclivo/database/numbering` (`nextTenantNumber` with `FIN_RECEIPT`, e.g. `REC-000001`), storing an immutable JSON `snapshot` at issuance plus `cancelledAt` and `reprintCount` counters.
- Receipts are generated only after payment status becomes `VERIFIED`.
- PDF rendering (`renderFeeReceiptPdfBuffer` via `pdfkit`) supports `A4` and compact `COMPACT_80MM` layouts stored privately on VPS disk via `@arclivo/storage` (`FinancePrivateBucket = "receipts"`).
- QR tokens (`createReceiptQrPayload` / `verifyReceiptQrSignature`) contain only receipt number, issue date, amount, status, and HMAC digest—never student PII, balances, or guardian details.
