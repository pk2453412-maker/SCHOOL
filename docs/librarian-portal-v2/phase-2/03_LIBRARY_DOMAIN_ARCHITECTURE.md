# 03 — Library Domain Architecture

Phase 2 preserves the canonical domain separation inside PostgreSQL (`packages/database/prisma/schema.prisma`):
- **Bibliographic records**: `LibraryBookTitle`, `LibraryAuthor`, `LibraryBookTitleAuthor`, `LibraryBookEdition`, `LibraryCategory`.
- **Physical copies**: `LibraryBookCopy` — unique `(schoolId, libraryId, accessionNumber)` and `(schoolId, barcode)`. Availability is always derived from `status` (`AVAILABLE | ON_LOAN | RESERVED | DAMAGED | LOST | UNDER_REPAIR | WITHDRAWN`).
- **Library members**: `LibraryMember` — linked exclusively to existing `Student` or `Employee` ERP records (no duplicated person master records).
- **Circulation records**: `LibraryLoan` + `LibraryRenewal` — unique `issueIdempotencyKey`, sequential transactions prevent duplicate active loans on a single copy.
- **Reservations**: `LibraryReservation` — `WAITING | READY | FULFILLED | CANCELLED | EXPIRED`.
- **Financial quotes**: `LibraryLoan.fineQuotedMinor` + `LibraryPolicy.fineMinorPerDay` — quote-only estimates, never silently posted as collected revenue.
- **Immutable inventory & audit events**: `audit_logs` via `writeAuditEvent` captures `library.acquisition_received`, `library.stock_verification`, `library.copy_updated`, `library.loan_marked_lost`, `library.csv_imported`, `library.book_updated`, and `library.category_updated`.

All Prisma queries inside `withTenantTransaction` run **sequentially** (zero `Promise.all` inside interactive transactions).
