# Bug Fix Report

## Provisioning and tenant setup

- Repaired the authorized platform school-provisioning service, API, and Super Admin multi-step wizard. Creation includes school identity, settings, initial branch, academic session, owner membership, subscription, configuration, and audit data in the supported transactional workflow.
- Preserved scope checks and idempotency/duplicate protections. The School Owner was not granted East Campus access.
- Local migration history is consistent: `pnpm db:status` reports 61 migrations and no pending migration. No migration was falsely marked applied and no production database was touched.

## Student, HR, and finance flows

- Fixed runtime schema validation on student/employee capacity fields and transactional query sequencing in the authenticated tenant context.
- Added stable idempotency keys for fee assignments.
- Reworked finance nested creates that combined scalar `schoolId` with nested relation writes; journal lines, invoice items, and payment allocations now use explicit transactional writes.
- Corrected private receipt file categorization to match the database constraint.

## Support flow defects found in runtime

- `TicketMessage.authorType` and `TicketStatusHistory.fromStatus`/`toStatus` lacked Prisma `@map` attributes for existing snake-case PostgreSQL columns. Added the mappings; no database migration was necessary.
- Ticket responses included database `BigInt` values for SLA duration. Updated API JSON serialization to encode those values as exact decimal strings and added a regression test.
- Reproduced the failure, confirmed each failed transaction rolled back, then verified ticket creation (`201`), school ticket list (`200`), and ticket detail (`200`) with the authenticated School Owner.

## Cleanup and verification

- Removed temporary fee-route diagnostic logging after the fee flows were verified.
- Corrected two `prefer-const` lint errors in HR capacity calculations.
- See [Final Demo School Report](FINAL_DEMO_SCHOOL_REPORT.md) for exact test, lint, and production-build results.
