# 12 — Lost, Damaged, and Digital Resources

## Lost & Damaged Workspace (`/portal/library/lost-damaged`)
- Dedicated register for `DAMAGED`, `UNDER_REPAIR`, `LOST`, and `WITHDRAWN` physical copies using existing `GET /api/v1/school/library/copies?status=...` and `PATCH /api/v1/school/library/copies/[copyId]`.
- Enforces `ALLOWED_COPY_STATUS_TRANSITIONS` server-side so `ON_LOAN` copies cannot bypass return or mark-lost workflows and `WITHDRAWN` copies remain archived.
- Preserves full historical copy IDs, accession numbers, barcodes, and loan history (zero destructive deletes).

## Digital Library Resources (Documented Scope Boundary)
- A dedicated `library_digital_resources` table does **not** currently exist in `packages/database/prisma/schema.prisma`.
- Per strict scope discipline (no unverified schema migrations or placeholder pages), Phase 2 did not add a fake Digital Resources screen or parallel file-hosting system. Schools currently share authorized learning PDFs via the existing LMS / Learning Resources module.
- Dedicated library e-book cataloging and entitlement scoping remain queued pending an isolated schema migration environment.
