# Parent Portal · Website, PWA and Android

The web portal and installed PWA share the parent shell. Android uses the same school day, assignment rules and campus artwork through portal-core.

| Phase | Scope | Completion criteria |
| --- | --- | --- |
| 1 · Overview and child selection | Shared green theme, navigation, current class, attendance, pending work, fee balance and upcoming meetings | Changing child clears the previous view. Unavailable data stays distinct from zero. Dashboard links and data respect the selected relationship. |
| 2 · Academic workflows | Timetable, calendar, subjects, learning resources, homework detail, exams and results | Check due dates, submissions, published marks, report cards and session changes against the student portal. |
| 3 · Attendance and finance | Attendance history, leave requests, fees, checkout, payment returns and receipts | Reconcile school dates, partial payments and receipts. Verify child access throughout each workflow. |
| 4 · Communication and services | Messages, notices, meetings, transport, hostel, library, documents, profile and support | Check each list and detail view, downloads, empty states and child changes. |
| 5 · Release review | Cross-role and per-child regression checks, Hindi, dark mode, accessibility, PWA installation and offline behavior, Android devices | Exercise real accounts, narrow screens and network recovery. Record device and release evidence before rollout. |

Phases 1–5 have local changes. See the Phase 5 checks and remaining device tests below before release.

## Phase 2 verification

- Website and installed PWA share the same academic views. The Android app uses the same homework filters, school dates, marks and lesson rules.
- Automated coverage includes returning to another session when exams are empty, returned assignments, zero and missing marks, calendar navigation, learning materials and child access.
- Before rollout, verify real school sign-in, attachment and PDF access, installed PWA behavior and Android device layouts with a linked guardian account.

## Phase 3 verification

- Attendance uses school dates, enrolled sessions, working-day overrides and separate half-day counts. Leave submission and withdrawal use the selected child and pending status.
- The website, PWA and Android share amount validation, partial payment rules and payment status messages. The browser can resume an Android order after sign-in and child selection. Confirmed receipts exclude cancelled records.
- Tests exercise child changes, denied access, partial amounts, duplicate clicks, order resumption and return status with simulated data. Verify redirects and downloads using school test accounts and gateway test credentials before rollout.

## Phase 4 verification

- The web and PWA views and Android screens share school-local meeting and hostel times, library filters and profile correction requests. Teacher conversations, notices, bookings and document links follow the selected child.
- Automated tests cover replies, notice visibility and acknowledgement, sibling changes, concurrent booking updates, reserved books, unavailable allocations, expired leave dates, document permissions and profile corrections.
- Release checks still require a signed-in school environment, stored PDF and image downloads, actual vehicle telemetry, an installed PWA and an Android device.

## Phase 5 verification

- A signed-in local demo parent with two linked children switched by keyboard and retained the selection after reload and offline recovery. At 320, 360, 390 and 1366 CSS pixels the Hindi dark dashboard fit the viewport. English light mode was also checked. Keyboard search opened and closed with Ctrl+K and Escape.
- Run `node scripts/qa/parent-pwa-offline.mjs` with Playwright Chromium. The isolated test serves the real service worker, retry code and offline page, verifies the public cache contents and restores the requested route and query in English light and Hindi dark modes.
- Chrome reported no installation errors on the signed-in site. Automated installation on that development server failed to fetch installation information. In a separate local fixture using the app manifest and worker, Chrome installed and launched the app, displayed the Hindi dark fallback and recovered online. Headless Chrome did not report standalone display mode.
- The focused web, shared and backend suites passed 133 tests. The mobile suite passed 37 tests with `node node_modules/vitest/vitest.mjs run --config apps/mobile/vitest.parent.config.ts --maxWorkers=1`. Coverage includes permission checks, sibling search isolation, network recovery, Hindi labels and child-specific query invalidation.
- Before rollout, check standalone launch with a signed-in school account, Android TalkBack, large system fonts, and switching children while requests are pending on a device. Also complete the live service checks from Phases 2–4.
