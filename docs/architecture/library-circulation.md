# Library Catalog and Circulation

## Scope

The initial Phase 24 library vertical slice provides tenant-scoped library
records, categories, book titles and editions, physical copies, member
registrations, borrowing policies, loans, renewals, reservations, returns, and
overdue fine quotes. It is an initial implementation, not a complete Phase 24
operations release.

The `@arclivo/library` package contains catalog and circulation rules and
strict Zod input schemas. Server workflows live in
`apps/web/src/server/library/` and use the verified school workspace context,
`withTenantTransaction`, and existing `library.*` permissions. The REST API is
under `/api/v1/school/library`.

## Data boundaries

- Titles, authors, editions, categories, copies, members, policies, loans,
  renewals, and reservations are school-scoped.
- Existing Student and Employee identities are referenced; library accounts
  do not create login identities.
- Library, member, and loan relationships use composite tenant-safe foreign
  keys. Loan relations also ensure that the member and copy belong to the same
  library.
- Physical copies are individually accessioned and barcoded; title/edition
  records are not duplicated for each copy. The portal supports keyboard-wedge
  USB scanner input and optional browser camera detection when permitted.
- Loans use transactional row locks and idempotency keys. Reservation queue
  priority is checked before issuing a copy. Returning or cancelling a ready
  reservation promotes the oldest waiting member under the edition lock.
- Reservation-ready in-app notices are created only for active student or
  employee account links and are deduplicated by reservation ID.
- `fineQuote` is an informational overdue estimate in minor currency units.
  It is not a posted receivable, payment, or paid/outstanding balance.

## Deliberate limitations

The library portal covers catalog, copy, membership, circulation, reservation,
and policy workflows, with a branch-scoped overview and CSV exports from shared
data tables. Browser print can produce an accession and barcode text register;
it does not render a machine-readable barcode image. Digital-resource delivery,
stocktake, fine approval/accounting posting, reservation expiration/reminders,
and other operations modules remain incomplete. The library module therefore
remains marked partial.
