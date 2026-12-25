# Student Portal test results

Automated tests and type checks passed as recorded below. Full suites ran before the final small lint fixes; the directly affected Student metric/workflow/visual tests and both typechecks were rerun after those fixes. These checks do not prove authenticated platform workflows.

| Check | Status | Result |
| --- | --- | --- |
| Student schedule state regression | PASS | 4/4 focused tests; exact last-period end, holiday/weekend/exam precedence and invalid periods. |
| Dashboard fallback error reporting | PASS | 4/4 focused tests; rejected optional query is marked, successful query is not. Timetable now propagates service errors. |
| Mobile Student workflow tests | PASS | 5/5 Student workflow tests, including scoped capabilities and school/user-isolated local drafts. |
| Student visual synthetic capture tests | PASS | 1 capture test; 34 HTML screen/theme/language states, including partial-data warning. Not real device/browser evidence. |
| Full repository unit suite | PASS | 139 files passed, 19 skipped; 711 tests passed, 31 skipped. |
| Full mobile suite | PASS | 54 files passed; 495 tests passed. |
| Security suite | PASS | 7 files passed; 40 tests passed. |
| Web typecheck | PASS | Student service and dashboard helper included after final service changes. |
| Mobile typecheck | PASS | Dashboard warning, screen and visual test config included after final changes. |
| Focused ESLint | PASS WITH WARNING | 0 lint errors; repository Next pages-directory configuration warning remains. |
| Production web/PWA build | NOT RUN | Previous phase builds exhausted Node heap; do not retry without a resource diagnosis. |
| Isolated PostgreSQL/API workflows | BLOCKED | Local Docker CLI cannot reach Docker Desktop Linux engine. |
| Browser/PWA install/offline/responsive | BLOCKED | No authenticated browser session. |
| Native Android runtime | BLOCKED | No `adb`, Android SDK environment or connected device. |

## Regression changes

- Added `tests/qa/student-dashboard-metrics.test.ts` for exact schedule-state boundaries and explicit optional fallback reporting.
- Dashboard API no longer invents a timetable when the timetable service errors.
- Android dashboard displays an accessible warning when optional sections fall back after an error.
