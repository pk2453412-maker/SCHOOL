# Quality gates and release blockers

## Gate model

The release report evaluates required gates for a specific current source revision. Missing evidence is **unverified**, not pass. A high aggregate pass count cannot override a failed or unverified mandatory gate.

Current required gates include functional run, every discovered role, every implemented module, feature-key evidence, full route-to-feature inventory linkage, visual evidence, generated document evidence, accessibility evidence, production build, typecheck, lint, migration verification, device verification, current-build manual checks, and open P0/P1 bugs. Several gates are deliberately unverified until their evidence source is integrated. CI outcomes are not ingested into the report. A partial inventory does not pass because one result exists.

Readiness meanings:

- `NOT VERIFIED`: no sufficient current-build evidence exists to make a readiness decision.
- `BLOCKED`: an environment or prerequisite prevents a required verification.
- `NOT READY`: required evidence failed or open critical bugs block the release.
- `READY FOR REVIEW`: all configured required evidence is verified and passes; human release review remains.
- `APPROVED_FOR_RELEASE`: an authorized reviewer approved that exact tested build after all required gates passed.

The API/UI also includes report review actions. Approval records reviewer, time, and notes; it never deploys. Approval requires the report to be `READY_FOR_REVIEW`, exact current revision/build match, and all stored mandatory gate results verified and passing. Rejecting records the decision and returns the report to not ready.

## Evidence-backed state today

No current revision is registered as a completed QA run in this checkout; the QA environment is not verified; the migration is not applied; no current-build browser, document worker, build/typecheck/lint ingestion, real device, or manual review evidence is recorded. Therefore production readiness is **NOT VERIFIED**. The latest Phase 3 report separately marks Phase 3 **BLOCKED**.

## Release blocker panel

Review `/admin/qa/quality-gates` and `/admin/qa/releases`. Each report is retained with source revision, build identifier, readiness status, gate evidence, and audit record. Resolve missing evidence in its owning CI or isolated QA workflow; do not mark manual items verified without reviewer evidence tied to the release candidate.

## Future gate configuration

No universal pass percentage or code-coverage threshold is introduced. Thresholds should be added only through reviewed repository configuration and tied to a measured acceptance requirement. Visual baseline approval, browser suite availability, migration results, staging, backups, and devices remain explicit evidence requirements where applicable.
