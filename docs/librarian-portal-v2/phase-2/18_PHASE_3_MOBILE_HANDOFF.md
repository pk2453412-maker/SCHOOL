# 18 — Phase 3 Mobile Handoff (Android & iOS Librarian App)

Phase 3 mobile clients MUST reuse these exact authenticated, tenant- & branch-scoped REST contracts (all return standard `{ data: ... }` or `{ error: { code, message } }` JSON envelopes):

| Capability | Method & Route | Permission |
|---|---|---|
| Library Desk Overview | `GET /api/v1/school/library/overview` | `library.view` |
| Authorized Libraries | `GET /api/v1/school/library/libraries` | `library.view` |
| Book Catalog Search | `GET /api/v1/school/library/books?search=&cursor=&limit=` | `library.view` |
| Book Detail & Copies | `GET /api/v1/school/library/books/[titleId]` | `library.view` |
| Fast Barcode / Accession Lookup (Camera Scan!) | `GET /api/v1/school/library/copies/lookup?code=...` | `library.view` |
| Copy Detail & Loan History | `GET /api/v1/school/library/copies/[copyId]` | `library.view` |
| Update Copy / Relocate / Status | `PATCH /api/v1/school/library/copies/[copyId]` | `library.manage_books` |
| Bulk Register Copies | `POST /api/v1/school/library/copies/bulk` | `library.manage_books` |
| Categories List / Update | `GET/POST /api/v1/school/library/categories`, `PATCH .../categories/[categoryId]` | `library.view` / `manage_books` |
| Shelf & Rack Locations | `GET /api/v1/school/library/locations?libraryId=` | `library.view` |
| Member Directory / Detail | `GET /api/v1/school/library/members`, `GET .../members/[memberId]` | `library.view` |
| Issue Loan (idempotent!) | `POST /api/v1/school/library/loans/issue` | `library.issue` |
| Return Loan / Return by Barcode | `POST .../loans/[loanId]/return`, `POST .../loans/return-by-barcode` | `library.return` |
| Renew Loan | `POST /api/v1/school/library/loans/[loanId]/renew` | `library.issue` |
| Mark Loan Lost | `POST /api/v1/school/library/loans/[loanId]/mark-lost` | `library.return` |
| Overdue Loans & Aging | `GET /api/v1/school/library/loans/overdue?libraryId=` | `library.view` |
| Reservations List / Create / Cancel | `GET/POST /api/v1/school/library/reservations`, `POST .../[id]/cancel` | `library.view` / `issue` |
| Fines & Quotes (Quote-Only!) | `GET /api/v1/school/library/fines?libraryId=` | `library.view` |
| Acquisitions History / Receive | `GET/POST /api/v1/school/library/acquisitions` | `library.view` / `manage_books` |
| Stock Verification History / Run | `GET/POST /api/v1/school/library/stock-verification` | `library.view` / `manage_books` |
| Barcode Labels PDF | `POST /api/v1/school/library/barcodes/pdf` (returns `application/pdf`) | `library.view` |
| Reports & CSV/PDF Export | `GET /api/v1/school/library/reports`, `GET .../reports/export` | `library.view` |

## Mobile Implementation Notes
- Use native camera Code 128 / ISBN barcode scanner wired directly to `GET /api/v1/school/library/copies/lookup?code=...` (for physical copies) and `GET /api/v1/school/library/books?search=...` (for ISBN lookups — never confuse ISBN with copy barcode!).
- Always generate a fresh UUID `idempotencyKey` per issue confirmation to keep offline retries safe.
- Display `postingStatus: "QUOTE_ONLY"` on fines transparently until a dedicated `library_fine_ledger` migration is approved.
