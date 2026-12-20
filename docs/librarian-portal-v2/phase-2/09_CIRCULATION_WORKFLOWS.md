# 09 — Circulation Workflows

- Existing atomic server workflows preserved inside `library.service.ts` (`issueLibraryLoan`, `returnLibraryLoan`, `returnLibraryCopyByBarcode`, `renewLibraryLoan`):
  - Unique `issueIdempotencyKey` prevents duplicate active loans.
  - Transaction locks copy availability, membership status, active loan count, and branch authorization.
  - Return condition review (`NEW | GOOD | FAIR | DAMAGED`) keeps damaged copies unavailable (`DAMAGED`) and notifies the oldest waiting reservation when a copy becomes available.
  - Renewals preserve history in `library_renewals` without creating duplicate loans.
- New Phase 2 **Circulation Enhancements**:
  - `GET /api/v1/school/library/copies/lookup?code=...` — mobile-ready barcode/accession lookup returning copy state + active loan details.
  - `GET /api/v1/school/library/loans/overdue` + `/portal/library/overdue` — server-calculated overdue days, aging buckets (`1–7`, `8–30`, `31+`), grace-aware fine estimates, excluding future and due-today loans.
  - `POST /api/v1/school/library/loans/[loanId]/mark-lost` — atomically marks active loan `LOST` and physical copy `LOST` with immutable `audit_logs` record.
