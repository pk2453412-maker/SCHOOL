# Offline Architecture & Synchronization

## Allowed vs. Forbidden Offline Data
- **Permitted (`apps/mobile/src/offline/safe-cache.ts` & `useOfflineQueueStore`)**:
  - Non-sensitive timetable summaries (`timetable_non_sensitive`, TTL max 24h)
  - School notice summaries (`school_notices_summary`)
  - Unsubmitted `HOMEWORK_DRAFT` payloads
  - Unfinalized `TEACHER_ATTENDANCE_DRAFT` payloads
  - Non-sensitive UI theme/language/bandwidth preferences
- **Strictly Prohibited from Persistent Offline Storage**: Auth access tokens (memory-only), refresh tokens (OS SecureStore only), employee salary slips/payslips, full student fee ledgers, medical records, restricted guardian lists, quiz answer keys, and confidential administrative reports. `writeSafeOfflineCache()` rejects sensitive category names at runtime.

## Sync Engine (`POST /api/v1/mobile/sync`)
- Scoped strictly to `(userId, schoolId)` with `localOperationId`, portable `idempotencyKey`, `expectedVersion`, and `clientCreatedAt`.
- Recorded server-side in `mobile_sync_operations` with unique `(schoolId, userId, idempotencyKey)` deduplication and states `PENDING_SYNC`, `SYNCED`, `CONFLICT`, `REJECTED`.
- On `CONFLICT` (e.g., submission already `SUBMITTED` online or attendance session no longer `DRAFT`), newer server state is preserved and surfaced to the user in `/(shared)/offline-queue` for review.
- Offline drafts never finalize attendance, submit homework, execute payments, approve workflows, or publish examination results.
