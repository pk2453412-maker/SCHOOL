# Failure evidence

Playwright writes failure screenshots, traces, and videos under each run's artifacts/qa/runs/RUN_ID/test-results/ directory. HTML and JSON reports are kept in the same run directory. `pnpm qa:report:open` opens the newest preserved Playwright HTML report, even if a later non-browser run produced the current unified report.

Failure capture was exercised on 2026-12-17 with a temporary intentionally failing assertion against an in-memory page. Playwright retained `test-failed-1.png`, `trace.zip`, and `video.webm` under `artifacts/qa/runs/qa-capture-selfcheck-e1cc7874/test-results/`. The temporary spec was removed. This expected reporter self-check is excluded from the combined suite result.

Vitest JSON output, unified results.json, and summary.json/summary.md are stored under artifacts/qa/runs/RUN_ID/. The latest copy is convenient and does not replace prior run history.

Artifacts are ignored by Git. They can contain page contents or fictional account details; review/redact them before sharing outside the local QA workspace. The result schema forbids secrets and private student/staff records.
