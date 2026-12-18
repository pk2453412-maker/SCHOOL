# Regression detection

## Comparison rules

Run comparisons use stable Vitest keys derived from the registered profile, source file, source line, and test name. The comparison endpoint selects only completed runs with the same profile and environment, and reports when revisions match or differ. Each run is bounded to 5,000 result rows for comparison.

The dashboard identifies:

- Previously passing tests that now fail.
- Previously failing tests that recover.
- Failures that recur, newly added or removed test keys, and newly skipped tests.
- Per-test duration changes when the same key exists in both runs.
- Missing prior evidence and truncated comparisons.

Trend API accepts date range, day/week/month grouping, profile, module, role, and build identifier. It groups recorded test results and coverage snapshots only, and marks insufficient data when a period has fewer than two executed results. Empty history stays empty. There is no arbitrary pass-rate threshold.

## Failure grouping

The worker classifies sanitized failure messages into application, flaky, fixture, test implementation, dependency, missing configuration, environment, resource exhaustion, or unknown categories. A stable fingerprint groups the same `testKey + failureType` into one QA bug while a separate occurrence record preserves each run/result. Resolved fingerprints reopen if observed again. Classification is provisional; severity starts at P2 and requires human review.

## Limits

- The worker's current Vitest reporter records test outcomes, but no browser screenshot, visual-diff, document-page, role, or route result comparisons exist without an executed profile that emits them.
- `sourceRevision` and build identity must be available for code-level regression interpretation. Unknown revisions weaken that interpretation.
- The UI comparison can display different revisions; it labels the context and does not imply causality.
- This checkout has no persisted Phase 5 QA worker results. Local focused unit-test results do not populate the Control Center history.

## Review procedure

Open `/admin/qa/regressions`, compare equivalent profile runs, inspect evidence and linked issues, then confirm whether the issue is a product defect or test/environment problem. Use `/admin/qa/bugs` for classification and repair tracking. Keep the failing result and occurrence history; a successful retry does not erase it.
