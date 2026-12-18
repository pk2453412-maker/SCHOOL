# Continuous QA architecture

## Status

Phase 5 adds change planning, recurring schedules, comparable-run reporting, historical trend APIs, reviewed manual evidence, in-app notifications, and a human release review to the Phase 4 Super Admin Control Center. The runtime reuses the Phase 4 fixed profile registry, dedicated BullMQ queue, worker, PostgreSQL records, and current isolation verifier. It does not create a second test runner.

The system is **implemented but not operationally verified** in this checkout. There is no fresh isolation attestation or QA execution run. The worker refuses to start or launch tests unless QA-only flags and a fresh isolation attestation are present.

## Lifecycle

1. Git compares the base and head revision, or lists local tracked and untracked changes.
2. Reviewed path rules map files to modules and dependencies. Unknown scope broadens selection to all four fixed profiles and lists coverage gaps.
3. An authorized Super Admin reviews the plan in `/admin/qa/code-changes` and may queue only registered profiles.
4. The existing queue and single-concurrency worker recheck the isolated QA environment before running an approved Vitest config.
5. Stable test keys, sanitized results, events, artifacts, and failure-grouped bug evidence are persisted.
6. Comparisons use the same profile and environment. Trend views use recorded results only.
7. A Super Admin reviews bug evidence and may generate a prompt for use in a normal development workflow. Prompts are never executed by the dashboard.
8. Release evidence is evaluated for one source revision. A human can approve a report only when all mandatory gates are verified and pass. Approval does not deploy.

The current feature inventory is derived from feature keys linked by ERP modules and discovered routes. Test results inherit a feature key only through a reviewed module-to-feature mapping. Release gates require current-build evidence for every discovered role, implemented module, and feature key, plus complete route-to-feature linking. These gates expose registry gaps and do not claim a workflow passed merely because its page loads.

## Fixed execution profiles

| Profile ID             | Registered scope                                       | Expected local duration | Known limitation                                       |
| ---------------------- | ------------------------------------------------------ | ----------------------: | ------------------------------------------------------ |
| `visual-primitives`    | Visual registry/layout primitives                      |                   2 min | No browser screenshots or route rendering              |
| `student-documents`    | Fictional student ID and certificate PDF/PNG structure |                   3 min | Not all document types; no QR decode or physical print |
| `website-builder`      | Website builder registry, renderer and source tests    |                   4 min | No full template gallery browser capture               |
| `accessibility-source` | Existing renderer/accessibility source test file       |                   2 min | Does not establish page-level browser accessibility    |

Each profile runs with at most two Vitest workers; the QA BullMQ worker concurrency is one. These are bounded source suites, not complete role, ERP, Playwright, or release acceptance.

## Trust boundaries

- The UI can submit only a fixed profile ID, reviewed schedule fields, and bounded report filters. It accepts no shell command, filesystem path, database URL, or target URL for execution.
- Scheduling uses the existing dedicated QA queue and a deterministic scheduler key per schedule. An active QA run prevents a scheduled run from overlapping it.
- Environment verification requires an explicit loopback QA database with a restricted runtime role, separate Redis logical DB 1–15, loopback QA app origin, exact `storage/qa` storage root, and fresh verifier attestation.
- Production is never a valid target. Test-only execution requires `ARCLIVO_QA_ENABLED=true` in the isolated process and is rejected in `NODE_ENV=production`.
- External email, SMS, WhatsApp, payment, push, domain, and publishing operations are not invoked by these source profiles.

## Durable records and known gaps

The additive migration stores schedules, run associations, failure fingerprints, build identifiers, report review data, notification preferences/events, and the existing QA run/result/event/bug evidence. Apply the migration only to the dedicated disposable QA database after reviewing `packages/database/prisma/migrations/20270423000100_qa_control_center/`.

There is no current CI result ingestion into QA gates, no database or browser profile registered with the worker, and no tested schedule lifecycle in a running Redis worker. Profile-unavailable and coverage-decrease alerts are not connected. Enabled scheduler reconciliation after Redis data loss is not currently automatic; inspect and re-enable schedules after queue recovery. Artifact retention is bounded during artifact discovery but a configurable cleanup/retention service is not implemented.

## Source map

- Change rules and plan: `apps/web/src/server/qa/control-center/change-selection.ts`
- Schedule validation: `schedule-registry.ts`; persistence and queue setup: `schedules.service.ts`, `queue.ts`
- Comparisons and trends: `continuous.service.ts`
- Manual evidence: `manual-verification.service.ts`
- Release gates and review: `dashboard.service.ts`
- Worker: `apps/worker/src/qa/qa-control-worker.ts`
- API routes: `apps/web/src/app/api/platform/qa/`
- UI: `apps/web/src/features/platform/qa/qa-control-center.tsx`, `continuous-qa-panels.tsx`
