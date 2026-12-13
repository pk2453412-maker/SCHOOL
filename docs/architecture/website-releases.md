# Website Release Lifecycle & Immutability

## Immutable Snapshot Model
Live traffic resolves strictly from `website_releases.snapshot` (never mutable draft pages). Approved CMS collections resolve strictly against `APPROVED`, non-archived content revisions.

## Lifecycle Transitions
`DRAFT` -> `VALIDATING` -> `VALIDATION_FAILED` | `PENDING_APPROVAL` -> `APPROVED` -> `SCHEDULED` | `PUBLISHING` -> `PUBLISHED` -> `SUPERSEDED` | `ARCHIVED` (plus explicit `FAILED` and `CANCELLED` recovery states).

## Concurrency-Safe Version Numbering
`createImmutableCandidateRelease` locks `(schoolId, 'website_releases')` using `pg_advisory_xact_lock` inside a serializable write transaction before allocating `v1`, `v2`, `v3`, enforced by `UNIQUE ("school_id", "website_id", "version")`.
