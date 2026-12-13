# Fee Payment Collection, Allocation, Credits, Refunds & Reversals (Phase 21)

## 1. Multi-Method Collection Lifecycle

Implemented in `apps/web/src/server/finance/fees.service.ts` (`collectStudentFeePayment`, `collectOrRecordStudentFeePaymentInTx`, `verifyClaimedPayment`):
- **Immediate Cash Settlement (`CASH`)**: Recorded in `FeePayment`, allocated transactionally within `CashRegisterSession`, triggers GL recognition and immutable `FeeReceipt` creation immediately.
- **Claimed Manual Transfers (`UPI`, `BANK_TRANSFER`)**: Start in `PENDING_VERIFICATION` status (`verifyImmediately: false` unless caller holds `school.fees.verify_payment` and confirms settlement); never treat a claimed reference or uploaded screenshot as cleared funds or issue a receipt before verification.
- **Cheque Tracking (`CHEQUE`)**: Follows explicit `ChequeStatus` transitions (`RECEIVED` -> `DEPOSITED` -> `CLEARED`, or `RETURNED` / `CANCELLED`). Returned cheques move the payment to `FAILED` without generating income or clearing student dues.

## 2. Deterministic Allocation & Concurrent Over-Allocation Defense

- `allocatePayment` (`packages/finance/src/payments/index.ts`) distributes payment amounts across selected `StudentFeeInvoice` records sorted by priority/user order without ever allowing invoice allocations to exceed remaining unpaid balance (`totalMinor - paidAllocations - creditAllocations`).
- PostgreSQL row-level locking (`SELECT ... FOR UPDATE` on `fee_payments` and invoices inside `withTenantTransaction`) combined with per-tenant `idempotencyKey` uniqueness prevents concurrent cashiers or parallel offline/online payments from over-allocating an invoice.

## 3. Advance Fee Payments (`StudentCredit`)

- When a verified payment exceeds total open invoice balances (or when paid in advance before invoice issuance), unallocated surplus is stored cleanly in `StudentCredit` (`amountMinor`) with GL posting:
  - `Debit: Cash / Bank Account (1010 / 1020)`
  - `Credit: Student Advance Payments Liability (2010)` — deferred until allocated to eligible future invoices (`CreditAllocation`).
- Available credit is strictly computed as `amountMinor - sum(creditAllocations) - sum(completedRefunds)`, preventing negative credit balances.

## 4. Refunds & Reversals

- **Fee Refunds (`FeeRefund`)**: Enforce state machine `REQUESTED` -> `APPROVED` -> `COMPLETED` (or `REJECTED` / `FAILED`). Total requested + approved + completed refunds on a payment cannot exceed `verifiedPayment.amountMinor`. `decideRefundApproval` enforces dual control (`requestedByUserId !== approverUserId` on `APPROVE`). Accounting postings execute only on `COMPLETED`.
- **Reversals (`reverseVerifiedPayment`)**: Posted payments and issued receipts are never hard-deleted. Reversing a verified payment creates a linked `FEE_PAYMENT_REVERSAL` balanced journal (`reverseJournalLines`), sets `FeePayment.status = "REVERSED"`, marks `FeeReceipt.cancelledAt`, and restores invoice receivable status.
