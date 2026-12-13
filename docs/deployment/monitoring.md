# Operations monitoring

Phase 10 registers support, operations, announcement, maintenance, and backup
job names in BullMQ but does not execute operational measurements or simulate
their success. PostgreSQL, Redis, Docker, host metrics, queue depths, and
backup freshness require verified collectors and VPS access.

The public status route is disabled by default and exposes only published
incident summaries when enabled.
