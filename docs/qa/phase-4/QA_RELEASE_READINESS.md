# QA release readiness

Statuses are `READY_FOR_REVIEW`, `NOT_READY`, `BLOCKED`, and `NOT_VERIFIED`. The current calculation yields:

- `NOT_READY` when a verified required gate failed.
- `NOT_VERIFIED` while any required evidence is missing.
- `READY_FOR_REVIEW` only when every required gate has verified passing evidence.

Functional, role, module, visual, document, and accessibility evidence is filtered to the current build revision. Critical open P0/P1 bugs are counted. Build, type-check, lint, isolated migration, and device checks are explicitly unverified because no CI result ingestion or device/manual evidence store exists. Missing gates prevent readiness. A saved report is a timestamped evidence record only; it never deploys or approves a release.

The dashboard computes thresholds in code today. Although the schema has `QaControlConfig`, reviewed configuration editing and threshold policy are not wired yet.
