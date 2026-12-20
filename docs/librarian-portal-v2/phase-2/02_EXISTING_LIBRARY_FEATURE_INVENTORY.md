# 02 — Existing Library Feature Inventory

| Capability | Classification | Notes |
|---|---|---|
| `Library`, `LibraryCategory`, `LibraryAuthor`, `LibraryBookTitle`, `LibraryBookEdition`, `LibraryBookCopy` Prisma models | Fully implemented | Existing PostgreSQL schema reused without destructive migrations |
| `LibraryMember`, `LibraryPolicy`, `LibraryLoan`, `LibraryRenewal`, `LibraryReservation` Prisma models | Fully implemented | Existing transactional rules preserved |
| `library.view`, `library.manage_books`, `library.issue`, `library.return`, `library.manage_fines`, `library.export` permissions | Fully implemented | Enforced via `runLibraryTransaction()` |
| Book catalog create/list/detail/edit | Implemented in Phase 2 | Added `getLibraryBookDetail`, `updateLibraryBook`, `/portal/library/catalog/[titleId]` |
| Categories CRUD & archive | Implemented in Phase 2 | Added `updateLibraryCategory`, `/portal/library/categories` (non-destructive archive) |
| Physical copies single/bulk add, edit, relocate, status transitions | Implemented in Phase 2 | Added `getLibraryCopyDetail`, `updateLibraryCopy`, `bulkAddLibraryCopies`, `lookupLibraryCopyByCode` |
| Shelves & rack location summary | Implemented in Phase 2 | Added `getLibraryLocationsSummary`, `/portal/library/locations` |
| ISO Code 128B barcode encoding, round-trip decode & PDF sticker sheets | Implemented in Phase 2 | Zero-dep `packages/library/src/barcode/` + `pdfkit` vector sheets + `/portal/library/barcodes` |
| CSV bulk book/copy import & preview | Implemented in Phase 2 | `parseBookImportCsv`, `neutralizeCsvCell`, `/api/v1/school/library/import` |
| Overdue books & aging buckets | Implemented in Phase 2 | `listLibraryOverdueLoans`, `/portal/library/overdue` |
| Lost & damaged status workflow | Implemented in Phase 2 | `markLibraryLoanLost`, `ALLOWED_COPY_STATUS_TRANSITIONS`, `/portal/library/lost-damaged` |
| Acquisition batch receiving & immutable history | Implemented in Phase 2 | Stored in `library_book_copies` + `audit_logs` (`library.acquisition_received`) |
| Stock verification & discrepancy report | Implemented in Phase 2 | Compares scanned codes vs expected inventory; saved in `audit_logs` (`library.stock_verification`) |
| Reports, daily circulation trend, popular titles, CSV/PDF export | Implemented in Phase 2 | `getLibraryReports`, UTF-8 BOM CSV + `pdfkit` PDF exports |
| Official Accountant fine ledger & receipt posting | Missing schema / Deferred | Existing schema only stores `fineQuotedMinor` quotes — zero fake payment posting added |
| Digital library resources dedicated table (`library_digital_resources`) | Missing schema / Deferred | No Prisma model exists yet; reuse existing LMS/document services until schema migration is verified |
