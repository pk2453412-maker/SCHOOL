# Phase 08 — missing and unverified features

## Confirmed and fixed

| Finding | Impact | Resolution |
| --- | --- | --- |
| Mobile HR date defaults used UTC calendar day, which can differ from the school day near midnight | Attendance, home, employee creation, shifts and lifecycle could start with the wrong date | These screens now use the configured school timezone; regression covers UTC vs Asia/Kolkata |
| Employee attendance register fetched at most 150 employees and calculated headline totals from the fetched subset | Schools above the limit got incomplete directory/report data | Added bounded pagination and server-wide summary aggregates; Android consumes totals and pages |
| Attendance timestamps could display in UTC rather than school-local time | Staff saw misleading punch times | Android attendance formats timestamps with the school timezone |
| Android branch transfer had no destination picker | A branch transfer could be submitted with no destination branch | Added an authorized-branch selector and required a choice before submission |

## Still unverified (not asserted missing)

- Runtime accessibility of every website action on PWA and Android, including recruitment, payroll, ID card and certificate delivery.
- Browser/PWA install, offline cache, update and push notification behavior.
- Multi-branch and multi-school record visibility, cross-role synchronization, leave balance persistence and payroll posting against an isolated PostgreSQL database.
- Large synthetic HR datasets, browser console, native Android lifecycle and downloadable artifact parity.

These require an isolated QA environment and authenticated test identities. See [BUG-TRACKER.md](./BUG-TRACKER.md) and [FINAL-REPORT.md](./FINAL-REPORT.md).
