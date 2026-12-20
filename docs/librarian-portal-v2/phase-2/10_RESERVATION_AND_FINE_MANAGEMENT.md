# 10 — Reservation and Fine Management

## Reservations
- Preserved `/portal/library/reservations`, `reserveLibraryBook`, `listLibraryReservations`, `cancelLibraryReservation` with queue priority (`WAITING → READY → FULFILLED / CANCELLED / EXPIRED`).

## Fines & Accounting Boundary
- New **Fines & Quotes** workspace (`/portal/library/fines`) + `GET /api/v1/school/library/fines` (`listLibraryFinesSummary()`):
  - Displays **Returned loan quotes** (`library_loans.fine_quoted_minor`) separately from **Active overdue estimates** (computed live via `calculateOverdueFine` using school policy `graceDays` & `fineMinorPerDay`).
  - Explicitly displays `postingStatus: "QUOTE_ONLY"` and an accounting boundary banner: estimates are **never** falsely reported as posted fee invoices, collected revenue, or accounting journals.
  - Duplicate payment posting and unauthorized Librarian waiver approval were intentionally **not** fabricated.
