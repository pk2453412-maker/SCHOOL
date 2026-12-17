# QA Automation Phase 1 test report

**Run date:** 2026-12-17

**Environment:** Local workspace without an isolated QA database

**Acceptance:** Blocked; see `REMAINING_BLOCKERS.md`.

## Results

| Check                                   |                           Result | Notes                                                                   |
| --------------------------------------- | -------------------------------: | ----------------------------------------------------------------------- |
| Existing baseline before changes        |                       475 passed | Existing skipped tests are listed in `TEST_INVENTORY.md`.               |
| Final combined configured QA suites     | 560 passed, 0 failed, 31 skipped | Four suites blocked: database, app smoke, role login, and regression.   |
| QA guard and report-normalization tests |                        12 passed | Includes unsafe-target refusal before any PostgreSQL connection.        |
| Website-builder mapped module           |                         8 passed | Two existing Vitest files.                                              |
| Chromium in-memory Playwright check     |                         1 passed | Does not start the application or connect to a database.                |
| Playwright failure evidence self-check  |                 Expected failure | Screenshot, trace, and video were all retained; temporary spec removed. |

The final combined suite run is preserved at `artifacts/qa/runs/qa-20261217175331-1b025190/`. Its component results were unit (498 assertions, including skipped assertions), mobile (20), API/service (35), and security (38). The four blocked suites were database, application smoke, role login, and regression. The focused 12-test foundation run, module run, browser check, and failure-evidence check were executed separately and are not added to the combined total.

## Discovered inventory

- **1,304** App Router source route files: 580 pages and 724 API handlers; one API handler's methods were unresolved by static discovery.
- **32** supported source roles: 6 platform roles and 26 school roles.
- **0** QA accounts provisioned and **0** verified role logins.
- **1,307** feature records, of which 5 have curated mappings to test files. Discovered routes and mapped files are not proof of behavioral coverage.
- Inventory and coverage limitations are detailed in `ROUTE_INVENTORY.md`, `FEATURE_COVERAGE_REPORT.md`, and `TEST_INVENTORY.md`.

## Blocked checks and safety outcome

The QA database configuration was absent (`.env.test.local` does not exist) and Docker was unavailable. Safety checks therefore stopped setup and the database suite before any connection. The application smoke suite also remained blocked; the standalone browser check used only a `data:` page. No migration, database write, role login, school fixture write, publication, delivery, or external provider operation was performed.

The isolated QA PostgreSQL/Redis configuration is prepared but unstarted. Completion requires a separate QA database with the marker and restricted logins, an approved fixture/account seeder, and genuine browser authentication against the QA app. The current result is a testing foundation, not complete Phase 1 acceptance or product coverage.
