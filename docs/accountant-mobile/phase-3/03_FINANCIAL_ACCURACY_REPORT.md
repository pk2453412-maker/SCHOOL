# 03 — Financial Accuracy & Scenarios A–J Report

All mobile and server financial logic uses **exact integer minor units (`bigint` paise/cents)** — zero IEEE-754 floating-point drift.

## Scenarios A–J Verification Summary
| Scenario | Formula / Rule | Expected | Verified Result | Layer | Status |
| --- | --- | --- | --- | --- | --- |
| A — Full Payment | ₹10,000 invoice − ₹10,000 payment | ₹0 balance | `0n`, alloc `1000000n` | `accountant-workspace.test.ts` | **PASS** |
| B — Partial Payment | ₹10,000 invoice − ₹4,000 payment | ₹6,000 balance | `600000n` (`₹6,000`) | `accountant-workspace.test.ts` | **PASS** |
| C — Approved Concession | ₹10,000 fee − ₹1,500 concession | ₹8,500 net payable | `850000n` (`₹8,500`) | `accountant-workspace.test.ts` + `@arclivo/finance` | **PASS** |
| D — Multiple Fee Charges | ₹6,000 + ₹2,000 + ₹500 (cap single alloc) | ₹8,500 total; single alloc capped at ₹6,000 | `850000n`, alloc `600000n` | `accountant-workspace.test.ts` + `allocatePayment` | **PASS** |
| E — Late Fee | ₹5,000 + ₹250 late fee | ₹5,250 payable | `525000n` (`₹5,250`) | `accountant-workspace.test.ts` + `calculateLateFee` | **PASS** |
| F — Daily Cash Closing | ₹10,000 + ₹15,000 − ₹3,000 − ₹1,000 | ₹21,000 closing | `2100000n` (`₹21,000`) | `accountant-workspace.test.ts` + `calculateCashRegisterSession` | **PASS** |
| G — Decimal Precision | ₹500.25 + ₹500.25 (plus `19.99` float trap) | ₹1,000.50 (`1999n`) | `100050n`, `"1000.50"`, `"₹1,000.50"` | `accountant-workspace.test.ts` | **PASS** |
| H — Refund Net Collection | ₹12,000 collected − ₹2,000 refunded | ₹10,000 net | `1000000n` (`₹10,000`) | `accountant-workspace.test.ts` + `evaluateRefundRequest` | **PASS** |
| I — Duplicate Payment Idempotency | Unique `createIdempotencyKey("fee")` | Distinct keys, length 8–120 | Verified unique & bounded | `accountant-workspace.test.ts` + schema | **PASS (unit)** |
| J — Failed Online Payment | `FAILED`/`PENDING` ignored from verified total | Only `VERIFIED`/`COMPLETED` counted | `400000n` only | `accountant-workspace.test.ts` + webhook tests | **PASS (unit)** |

## Additional `@arclivo/finance` Enterprise Invariants (5/5 PASS)
- Zero-drift installment splitting (`100_000n / 3` → `[33_333n, 33_333n, 33_334n]`)
- Double-entry Trial Balance, Income & Expenditure, Balance Sheet, Cash Flow reconciliation
- Closed period posting lock (`CLOSED` throws)
- Self-approval prevention for expenses (`submittedByUserId === approverUserId` throws)
- Immutable `%PDF` receipt generation & HMAC-signed minimal QR payload verification (no PII in QR)
- CSV formula-injection neutralization (`'=CMD`) and XLSX round-trip integrity
- Multi-crore precision formatting (`99999999999n` → `₹99,99,99,999.99`)
