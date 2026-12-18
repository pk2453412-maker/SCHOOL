# QA Control Center user guide

Open **Platform admin → Quality Assurance** at `/admin/qa`. Only platform actors with the QA view permission can access it. The default Super Admin role has view and manage permissions.

## Read the overview

- The environment panel must say `VERIFIED` before a run can be queued.
- Counts and pass rate come from persisted QA results. Empty results show zero or “not recorded”; they are not seeded with sample metrics.
- Role, module, and route coverage count only registries with recorded result keys. Registered inventory size does not count as test coverage.
- Release gates that lack evidence for the current build remain `NOT VERIFIED`.

## Run an approved profile

Choose one of the four fixed profiles on the overview. Confirm the scope in the dialog. The server validates the profile ID and repeats the isolation attestation check before adding the job. Browser refresh or logout does not cancel a queued worker job. The dashboard polls persisted progress and recent events. Use **Cancel run** to stop queued work immediately or request a graceful stop for active work.

Available profiles: visual QA foundations, fictional student documents, website builder source suite, and accessibility source checks. Their actual test count is unknown until Vitest reports it. They do not represent full ERP workflow coverage.

## Review records

- **Test runs / Run history:** inspect persisted statuses, counts, revision, duration, and event trace.
- **Coverage gaps:** compare discovered route, role, and module registries with recorded results.
- **Documents:** PDF and PNG previews appear only after the worker finds and registers real files from a run.
- **Bug register:** create a manual QA issue, move it through review/work states, and generate a repair prompt for human review. The prompt is text only.
- **Release readiness:** save a report with current-build evidence and blockers. Saving a report never deploys or approves a release.
- **Export JSON:** downloads a sanitized report with source revision, generation date, and limitations.

## Current limits

There are no browser test profiles, physical device runs, approved visual baselines, report-card/employee document suites, page-level accessibility scans, or historical comparison screen yet. Do not interpret missing evidence as a pass.
