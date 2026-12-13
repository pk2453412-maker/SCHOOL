# Library Operations Security

Library APIs derive school identity from the verified server-side session and
execute tenant data access through `withTenantTransaction`. Browser-supplied
school identifiers are not accepted. Library branch access is checked against
the current verified workspace and effective school permission grants; a
branchless library requires school-wide scope.

The database migration adds composite tenant-safe foreign keys, `ENABLE` and
`FORCE ROW LEVEL SECURITY` policies scoped by `app.current_school_id`, unique
copy/accession and barcode constraints, and deletion guards for circulation
history. The schema and migration have not been applied to a live PostgreSQL
database in this development environment; runtime-role and RLS behavior remain
unverified.

Issue, return, renewal, and reservation mutations run in tenant transactions.
Copy, edition, member, and loan rows are locked where concurrency affects
eligibility or availability. Issue and reservation operations require
idempotency keys. Idempotency replay also rechecks branch permission.

Barcode lookups are school-scoped and require circulation permission. Camera
scanning is opt-in, requested only after a user action, and stops after one
code or a bounded timeout. Reservation-ready notices go only to active account
links for the member identity and contain no student or staff personal data.

Input objects use strict Zod schemas, with bounded lists and validated UUID,
status, date, and amount fields. Responses serialize BigInt amounts as
decimal strings. Fine quotes are not financial postings and do not restrict
student or employee access to education services.

Audit events use entity identifiers and operational metadata only. Library
fine collection, staff/student document access, and digital-resource licensing
must use their respective authorized workflows when those features are
implemented; they are not implied by this catalog/circulation slice.
