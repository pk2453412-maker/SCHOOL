# 05 — Catalog and Physical Copy Management

## Catalog
- Bibliographic create/list/search preserved (`/portal/library/catalog`, `/api/v1/school/library/books`).
- New **Book Detail** route (`/portal/library/catalog/[titleId]`) + `GET/PATCH /api/v1/school/library/books/[titleId]` (`LibraryBookDetailView.tsx`):
  - Full status breakdown (`Total`, `Available`, `On Loan`, `Damaged / Lost`).
  - Inline bibliographic metadata editor (title, subtitle, comma-separated authors, language, recommended grade).
  - Edition list with ISBN-10/ISBN-13 display (books without ISBN remain supported).
  - Inline bulk copy registration directly into any edition.

## Categories
- New **Categories** page (`/portal/library/categories`) + `PATCH /api/v1/school/library/categories/[categoryId]` (`LibraryCategoriesView.tsx`):
  - Searchable parent–child category hierarchy.
  - Non-destructive Archive / Restore (never deletes categories linked to existing editions).
  - Self-parenting blocked server-side (`400 INVALID_PARENT`).

## Physical Copies & Locations
- `getLibraryCopyDetail`, `updateLibraryCopy`, `bulkAddLibraryCopies`, and `lookupLibraryCopyByCode` in `library-phase2.service.ts`.
- Strict status transition guard `ALLOWED_COPY_STATUS_TRANSITIONS`: `ON_LOAN` copies cannot be arbitrarily forced back to `AVAILABLE` — they must go through Return or Mark-Lost.
- New **Shelves & Locations** page (`/portal/library/locations`) + `GET /api/v1/school/library/locations` aggregates live Total, Available, On Loan, Reserved, and Issues/Lost counts per library/rack/shelf.

## CSV Bulk Import
- `parseBookImportCsv` (`packages/library/src/catalog/index.ts`) supports RFC-4180 quoted values, UTF-8 BOM stripping, ISBN checksum validation, row-level errors, and `BOOK_IMPORT_CSV_TEMPLATE`.
- `POST /api/v1/school/library/import` supports `mode: "preview"` (dry run) and `mode: "commit"` (matches existing editions by ISBN without silently overwriting them).
