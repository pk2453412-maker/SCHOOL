# Principal Portal bug tracker

## Confirmed defects fixed

| ID | Priority | Problem | Root cause | Fix applied | Retest status |
| --- | --- | --- | --- | --- | --- |
| PR-001 | P1 | Principal Android dashboard omitted the available student and teacher overview counts, and the Principal dashboard preset did not include the staff count consumed by the screen. | Native dashboard only rendered its executive KPI payload; the shared Principal widget preset had no employee-count widget. | Added the authorized employee count to the Principal preset and rendered a permission-gated School Overview section using student, teacher and employee dashboard widgets. Added Hindi labels and shortcut destinations. | Passed mobile Principal dashboard regression and existing native parity/RBAC tests (15 tests across 3 focused files). Device runtime remains blocked. |
| PR-002 | P1 | Upcoming examinations could include past/completed records and were not guaranteed to be shown nearest-first; the dashboard's date boundary used UTC instead of the school's timezone. | Dashboard selected from an incorrectly sorted broad status list and computed “today” from UTC. | Added a Principal-specific selector that permits active schedule statuses, filters from the school-local date, sorts nearest-first and applies the requested limit. | Passed 3 focused date/status/order/limit regression tests. Authenticated database comparison remains blocked. |

## Verification blockers (not product defects)

| ID | Priority | Blocked area | Exact reason | Next evidence needed |
| --- | --- | --- | --- | --- |
| PR-B01 | P1 | Authenticated database and cross-portal workflows | The isolated PostgreSQL/Redis QA environment could not be started because the Docker Desktop Linux engine was unavailable. | Start the isolated QA services, seed synthetic school data, and exercise read/write and approval workflows without production data. |
| PR-B02 | P2 | Website/PWA browser and responsive visual QA | No authenticated browser session was available for the Principal portal. | Use a test Principal account and capture 360, 390, 768, 1024, 1366 and 1920 px views, install/offline/update flows and console evidence. |
| PR-B03 | P2 | Android native runtime QA | No Android emulator/device session or `adb`/Android SDK environment was available. Expo export only verifies JavaScript bundling. | Run the exported app on a supported emulator/device and exercise navigation, lifecycle, permissions, files and approvals. |
| PR-B04 | P2 | Web production build | No Phase 2 production build was run. Prior Phase 1 attempts exhausted the available Node heap at the default and 3 GB settings. | Re-run once on a machine/CI worker with sufficient memory and record the build output. |

No unresolved reproducible Principal product defect was confirmed in the source and automated checks completed for this phase. This does not mean all Principal features passed runtime QA.
