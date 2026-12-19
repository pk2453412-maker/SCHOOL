# Synchronization policy

- Bounded queue for explicitly approved operations with unique idempotency keys, duplicate prevention, bounded retries, account/school scope, operation status, failure recovery, and cancellation where supported.
- Authorization is revalidated before replay; queued operations are not automatically replayed after an account or school change.
- Conflicts (version changes, updated/deleted server records, permission changes, expired academic periods, locked records) are surfaced for review and never silently overwrite server data.
- Offline queue screen (`app/(shared)/offline-queue.tsx`) exposes pending operations and retry/cancel controls.

## Verification status

Core sync/safe-cache tests pass. Multi-device conflict and network-recovery execution is pending.
