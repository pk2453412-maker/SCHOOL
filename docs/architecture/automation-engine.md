# Automation Engine Architecture

Arclivo School Cloud maintains **one centralized multi-tenant no-code workflow automation engine** (`@arclivo/automation`, Next.js server adapters under `apps/web/src/server/automation/`, and BullMQ worker queue `arclivo-automation` under `apps/worker`).

## Core Design Principles
- **Multi-Tenant PostgreSQL Isolation**: Every `auto_*` table uses UUID primary keys, tenant-safe `[id, schoolId]` composite foreign keys with `ON DELETE RESTRICT`, and `ENABLE` + `FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`.
- **Single-Engine Codebase**: Schools share the same visual workflow editor, registry, scheduler, checkpoint runtime, and execution worker without per-school code forks.
- **No Unbounded Bypass**: Workflows never bypass RBAC, subscription feature gates, PostgreSQL RLS, financial immutability, attendance finalization, result publication, or Phase 25 communication suppression/consent/budget policies.
