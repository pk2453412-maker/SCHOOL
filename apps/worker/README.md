# Worker runtime

The TypeScript process validates and connects to Redis and supports graceful
SIGINT/SIGTERM shutdown. BullMQ is installed for future queue processing, but
there are no registered queues, processors, or school automation jobs in
Phase 1.

Future queue names and payloads must be tenant-aware; jobs must derive tenant
identity from trusted server-side records, validate payloads, use bounded
retries and backoff, be idempotent, support deduplication where appropriate,
and report terminal failures without leaking personal data.
