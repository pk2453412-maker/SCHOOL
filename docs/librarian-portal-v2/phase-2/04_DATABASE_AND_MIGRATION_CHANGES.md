# 04 — Database and Migration Changes

**No Prisma schema edits or destructive migrations were applied in Phase 2.**

Why:
- Dev PostgreSQL (`127.0.0.1:55432`) had 0 seeded schools and QA Compose DB (`127.0.0.1:55433`) was offline, so an isolated database migration dry-run could not be executed safely.
- The existing 12 library models (`libraries`, `library_categories`, `library_authors`, `library_book_titles`, `library_book_title_authors`, `library_book_editions`, `library_book_copies`, `library_members`, `library_policies`, `library_loans`, `library_renewals`, `library_reservations`) plus `audit_logs` already supported Phase 2 catalog, physical copy, circulation, acquisition receiving, stock verification audit trails, and reporting cleanly.

Recommended future migrations (once isolated DB QA environment is active):
1. `library_fine_ledger` (only if schools require posting overdue/lost charges directly into finance invoices & Accountant settlement workflow).
2. `library_digital_resources` (for school-owned e-books/PDFs with audience scoping).
3. `library_locations` (optional normalized room/rack/shelf master table if free-text `rack`/`shelf` on `library_book_copies` becomes insufficient).
