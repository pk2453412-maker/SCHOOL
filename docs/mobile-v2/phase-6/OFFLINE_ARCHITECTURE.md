# Offline architecture

- Existing safe cache stores only authorized non-sensitive data (timetable, calendar, selected published materials/notices, approved drafts) with scope isolation.
- Compact offline status indicator distinguishes offline, reconnecting, synchronizing, up to date, and synchronizing failed; cached data is not presented as freshly fetched.
- Offline drafts support approved draft workflows and are distinguished from server-submitted records.
- Consequential operations (payments, refunds, payroll, official results, certificates, privileged approvals) require confirmed server connectivity and are never shown as completed while offline.
- Cache cleanup occurs on logout, account/school switch, authorization loss, revocation, and expiry.

## Verification status

`tests/mobile-offline-sync.test.ts` passes (2 tests). Real network-loss/recovery, draft persistence across app termination, and conflict behavior were not device-verified.
