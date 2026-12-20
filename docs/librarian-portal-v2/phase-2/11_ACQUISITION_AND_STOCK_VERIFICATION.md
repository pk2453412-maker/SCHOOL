# 11 — Acquisition and Stock Verification

## Book Acquisition (`/portal/library/acquisition`, `GET/POST /api/v1/school/library/acquisitions`)
- Supports `PURCHASE`, `DONATION`, `TRANSFER`, `REPLACEMENT`, and `OTHER` receiving methods directly into existing catalog editions.
- Allocates unique sequential accession numbers & barcodes inside a single database transaction (`nextCopyIdentifiers()`), sets `purchasedAt`, `acquisitionCostMinor`, `currencyCode`, `rack`, `shelf`, and `condition`.
- Persists an immutable `audit_logs` record (`library.acquisition_received`) containing reference number, method, supplier/donor, total copies, and total recorded cost.
- Unreceived orders are **not** inserted as available inventory.

## Stock Verification (`/portal/library/stock-verification`, `GET/POST /api/v1/school/library/stock-verification`)
- Reconciles scanned/pasted barcodes or accession numbers against expected non-withdrawn inventory for a library, rack, or shelf scope.
- Distinguishes: **Verified**, **Pending / Missing**, **On Loan (excluded from missing)**, **Location Mismatch**, **Unknown Identifier**, **Duplicate Scan**, and **Damaged**.
- Never silently alters inventory or marks unscanned copies as lost.
- Persists an immutable snapshot in `audit_logs` (`library.stock_verification`) and supports one-click UTF-8 CSV discrepancy export (with formula neutralization).
