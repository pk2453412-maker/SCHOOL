# Parent Mobile Feature Inventory — Phase 5

Scope: screens in `apps/mobile/app/(parent)` plus shared authentication, settings, notifications, and document viewer. A source integration is not counted as a live workflow pass.

| Feature | Current implementation | Status | Evidence / gap |
| --- | --- | --- | --- |
| Authentication and session | Shared school discovery, sign-in, MFA/session handling, restoration, and logout | PARTIALLY_TESTED | Shared auth unit tests pass; no isolated Parent account was available for browser/device login. |
| Guardian and child context | Bootstrap-linked children; active child uses `selectedChildId`; academic/fee access flags are checked | PARTIALLY_TESTED | Child picker component and cache isolation are tested. Photo and school identity per child are not present in the child payload. |
| Home dashboard | School/user identity, fee balance, homework/result counts, quick links, announcements, transport/hostel summary, latest published results | PARTIALLY_TESTED | API is wired. Today attendance, timetable, upcoming exam schedule, and school events are not supplied by this dashboard contract. |
| Academic monitoring | Attendance calendar, homework list, published examination results | PARTIALLY_TESTED | Result display now maps the nested `examination.name` and `academicClass.name` API shape. No live guardian data was queried. |
| Leave | Child scoped request history and leave request submission | PARTIALLY_TESTED | GET/POST routes are wired; mutation and approval synchronization are not exercised. |
| Fees and receipts | Child fee ledger, invoice list, payment checkout, server-side verification, receipt/document links | BLOCKED | Payment path exists; no verified payment sandbox or isolated QA ledger was available. No payment was initiated. |
| Updates and communication | School announcements, capability-gated inbox list, PTM and school-enquiry links | PARTIALLY_TESTED | Announcements and inbox have loading/error/empty handling. Conversation rows do not open a thread in the current mobile UI. |
| PTM | Available slots, bookings, and booking action | PARTIALLY_TESTED | Parent API is wired; booking/rescheduling/cancellation was not executed. |
| Documents | Child scoped document list and secure document viewer route | PARTIALLY_TESTED | Download permission and content were not checked against a QA account. |
| Transport and hostel | Assigned route/trip summary and hostel allocation summary | PARTIALLY_TESTED | Read-only dashboard integration; no live tracking or remote transport integration is claimed. |
| More/settings | Shared settings, help, notifications, and logout entry points | PARTIALLY_TESTED | Shared unit coverage exists; Parent-specific preferences were not device verified. |

The Parent workspace has five bottom tabs: Home, Academics, Fees, Updates, More. Features with no existing authorized API are listed as gaps rather than simulated.
