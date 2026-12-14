# Final System Architecture — Arclivo School Cloud

> **Verification boundary:** This document describes the repository's target architecture. Phase 30 verified source configuration and offline checks only. It did not verify live PostgreSQL roles/RLS, Redis, VPS storage, production network paths, backups, or deployed instances. See [release readiness](../RELEASE_READINESS.md).

## Overview

Arclivo School Cloud is a single multi-tenant SaaS codebase deployed across four core runtimes backed by PostgreSQL 17 with Row-Level Security (RLS), Redis 7, BullMQ workers, and local persistent VPS object storage:

- **Web & API (`apps/web`, `@arclivo/web`)**: Next.js 16 App Router application serving the platform marketing site (`/`), legal & status pages (`/privacy-policy`, `/terms`, `/help`, `/status`), Super Admin control plane (`/admin/**`, `/platform/**`), multi-tenant School ERP & user portals (`/portal/**`), dynamic school public websites (`/sites/[slug]/**`), and REST API endpoints (`/api/health`, `/api/ready`, `/api/auth/**`, `/api/v1/**`).
- **Background Worker (`apps/worker`, `@arclivo/worker`)**: Node.js BullMQ runtime processing CMS, website publication, student batch, HRMS, academics, attendance, finance, payroll, examinations, LMS, communication, automation, and analytics export queues. Unimplemented billing/domain/support stubs fail closed without faking delivery.
- **Mobile Application (`apps/mobile`, `@arclivo/mobile`)**: Single unified React Native + Expo SDK 58 + Expo Router codebase (`com.arclivolabs.schoolcloud` on Android/iOS) consuming `/api/v1/mobile/**` and `/api/v1/**`, fetching school branding dynamically only after school-code resolution and authentication.
- **Shared Workspace Packages (`packages/*`)**: Shared business logic, Zod validation schemas, TypeScript contracts, theme tokens, API client, and database/auth/permission engines without importing server secrets or Prisma Client into client/mobile bundles.

## Database & Tenancy Model

- Shared PostgreSQL 17 instance (`packages/database/prisma/schema.prisma`) with transaction-scoped `app.current_school_id`, `app.current_branch_id`, `app.current_academic_session_id`, and actor metadata set inside `withTenantTransaction(...)` via `set_config(..., ..., true)` (`is_local = true`).
- Separate migration credentials (`DATABASE_MIGRATION_URL`) and restricted non-superuser runtime credentials (`DATABASE_URL`) enforced via `infrastructure/database/bootstrap-roles.sql`.
- Persistent VPS storage layout rooted at `STORAGE_ROOT` (`/srv/arclivo-school/storage`) partitioned into `public/schools/<schoolId>/...` and `private/schools/<schoolId>/...` using randomized UUID file identifiers and `realpath` traversal validation (`@arclivo/storage`).
