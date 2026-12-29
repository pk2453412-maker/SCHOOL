# Teacher portal across web, PWA and Android

## Phase 1 — Sign-in, dashboard and navigation

The Teacher home screen uses the Student portal palette and campus illustration. The shared dashboard model distinguishes a holiday, no classes, missing assignments, unavailable timetable, current class, next class and a completed day. A teacher's attendance permissions control the corresponding tab. Login registers the device, and the telemetry endpoint checks the session binding before recording the audit event.

### Checks on the local demo school SPS-DEMO-001

| Check | Observed result |
| --- | --- |
| Website | Teacher login and dashboard returned 200. At 320, 390 and 1360 px the page fit the viewport. More opened and closed. The offline banner cleared on reconnect. |
| Isolation | Student access to the Teacher dashboard and class list returned 403. |
| Android | The existing Sunrise QA client loaded the current Metro bundle on the API 37 emulator. Teacher sign-in, workspace selection and the live dashboard worked. |
| Registration | The original 500 was corrected. The API returned 201 for the session device, 403 for a mismatched key and 200 on sign-out. |
| PWA | The shared portal manifest passed Chrome's installability check. The installed app displayed Teacher home in standalone mode via Open in app. Automated direct launch reached Teacher home in browser mode. The separate school-branded manifest is unconfigured in this demo. |
| Data | The live teacher had no periods today. Automated tests exercised active periods, assignments and holidays. |

Local screenshots are in `artifacts/qa/teacher-redesign-phase1/verified-*.png`. No release APK or production deployment was produced.

## Phase 2 — Teaching workflows and release checks

### Changes

- Homework creation and individual extensions load the complete assigned roster in pages of 100, deduplicate students, and show a retry on failure. The Android extension picker includes students beyond the first twelve and supports name or admission number search.
- Task shortcuts check homework grants. Daily register tasks depend on attendance access. Teacher Help now opens inside the teacher workspace and only offers school support tickets where permitted.
- Marks Entry shares five attendance statuses, validation and read-only submission states across web, PWA and Android. Zero counts as a score, an empty present score remains incomplete, and non-present entries carry no score. Locked rows are excluded from edits.
- Rejected credentials during Android sign-in now prompt for the login ID and password. Expired authenticated sessions keep their separate message.

### Verification on SPS-DEMO-001

Evidence is in `artifacts/qa/teacher-phase2-final/`. The local APK targets an x86_64 emulator with a development server at 10.0.2.2:3000 and uses a local QA signing key.

| Surface | Checks |
| --- | --- |
| Website and installed Chrome PWA | 26 HTTP 200 route responses per surface including the original support destination. The first run exposed a roster request error and restricted support page. See routes.json for the original run and recheck.json for Homework, submissions, tasks, the replacement Help page and search. Standalone display mode was checked separately from viewport width. |
| Android API 37 | Teacher login, device registration and dashboard returned 200, 201 and 200. The assigned class showed two students and Homework listed two assignments. No exam was assigned and no submissions were available. |
| Automated | 63 web and shared tests plus 19 mobile tests. Both TypeScript checks passed during implementation. |

The final APK restored the session after an in-place update. Home and Tasks were rechecked. The web and installed PWA Marks Entry recheck returned 200 with no horizontal overflow (marks-check.json).

Android captures across the QA builds include analytics, assessments, attendance, calendar, classes, create, exams, home, homework, lessons, marks, materials, more, review, schedule, students, syllabus, tasks.

Opening a screen does not establish persistence. No live grades, attendance, messages, or leave decisions were submitted. Linked student and parent visibility, full offline replay, all Hindi and dark mode screens, direct standalone launch, and physical Android phones remain unverified.
