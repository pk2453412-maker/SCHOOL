# Workflow Versioning & Activation Separation

Published workflow versions (`AutomationWorkflowVersion` in `PUBLISHED` status) are immutable historical snapshots.

- Publishing a workflow (`POST /api/v1/school/automation/workflows/[id]/publish`) creates or seals an immutable version with verified DAG validation and SHA-256 hash (`graphSha256`), separate from live activation.
- Activation (`POST .../activate`) explicitly enables `auto_triggers` and `auto_schedules` against `activeVersionId` after verifying school quota headroom.
- Subsequent builder edits (`PATCH .../workflows/[id]`) automatically fork a fresh `DRAFT` version (`latestVersionNumber + 1`) without mutating running or historical executions.
