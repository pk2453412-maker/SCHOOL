# Vice Principal UI audit

## Role and surface review

- Confirmed the actual `VICE_PRINCIPAL` role in the permission registry. It uses a dedicated 5-tab Android workspace inside the shared school app; there is no separate Vice Principal APK.
- Reviewed the dedicated VP dashboard, operations, substitutions, academics, approvals, reports and More screens, plus shared leadership routes referenced by these screens.
- Website/PWA use the shared role-filtered school portal. The role grant inventory is not a claim that all 356 portal page files are Principal/Vice Principal pages.

## Changes made

| Screen/behavior | Change | Evidence |
| --- | --- | --- |
| Operations | Uses the school's timezone for Today/Tomorrow and current-period classification. | Regression coverage checks a school-local date rollover and time of day. |
| Substitutions | Uses the school's local date for timetable, staff attendance and override date requests. | Existing substitution UI test verifies conflict display, confirmation before POST and request payload; timezone helper regression added. |
| Dashboard examinations | Receives active upcoming exams sorted by nearest date. | Dashboard selector regression covers past/completed/cancelled filtering and order. |

## Visual QA boundary

No authenticated browser, PWA session or Android runtime was available. The requested 360, 390, 768, 1024, 1366 and 1920 px browser layouts were not rendered. No screenshot or before/after visual comparison is claimed. Touch targets, safe areas, keyboard behavior, tables, charts and modal placement remain runtime-review items.

Screenshot directories are present under `screenshots/website`, `screenshots/pwa`, `screenshots/android`, `screenshots/before` and `screenshots/after`; they are empty pending runtime access.
