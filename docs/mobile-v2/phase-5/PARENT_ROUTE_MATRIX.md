# Parent Route Matrix — Phase 5

There are 10 Parent route files, excluding the layout. `PARTIALLY_TESTED` means the screen and API wiring were reviewed, but a verified isolated Parent backend session was unavailable.

| Route | Navigation | Main behavior / API | Status |
| --- | --- | --- | --- |
| `/(parent)` | Home tab | Parent dashboard with `studentId` | PARTIALLY_TESTED |
| `/(parent)/academics` | Academics tab | Attendance, homework, published results | PARTIALLY_TESTED |
| `/(parent)/fees` | Fees tab | Student ledger, checkout, payment verification | BLOCKED |
| `/(parent)/messages` | Updates tab | Announcements, inbox list, PTM and enquiry links | PARTIALLY_TESTED |
| `/(parent)/more` | More tab | Parent service links and shared settings | PARTIALLY_TESTED |
| `/(parent)/leave` | Hidden stack route | Request history and leave submission | PARTIALLY_TESTED |
| `/(parent)/meetings` | Hidden stack route | Slot listing and booking | PARTIALLY_TESTED |
| `/(parent)/documents` | Hidden stack route | Child documents and secure viewer handoff | PARTIALLY_TESTED |
| `/(parent)/transport-hostel` | Hidden stack route | Assignment and trip/room summary | PARTIALLY_TESTED |
| `/(parent)/payment-return` | Hidden stack route | Return state and backend verification | BLOCKED |
No Parent route was marked PASS because live route/session behavior and record scope were not run against isolated QA accounts.
