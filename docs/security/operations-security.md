# Operations Security

Every school operation derives school, user, membership, role, and branch scope from the authenticated server context. Services use tenant transactions, registered operation permissions, composite tenant relations, and branch checks on reads and writes. The Phase 24 additive models are configured for forced PostgreSQL row-level security. Existing student, employee, guardian, vendor, and finance identities are reused.

Sensitive actions record audit events and idempotency keys. Requisition approval, inventory issue/transfer approval, stocktake approval, and lost-property release apply separation-of-duties checks. Student pickup requires a verified active guardian link and authorized relationship followed by staff identity verification. Precise student trip and hostel data are permission-scoped.

Prisma schema validation does not prove PostgreSQL RLS behavior. No restricted runtime credential is configured, so cross-tenant RLS, branch-boundary integration, and concurrent write tests remain unverified. Do not treat module entitlements as a substitute for route permission checks.
