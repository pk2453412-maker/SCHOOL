# Missing and out-of-scope features

## Confirmed missing receptionist-specific features

| Feature | Discovery result | Status |
|---|---|---|
| Incoming/outgoing/missed call log with outcomes, duration and callbacks | No dedicated receptionist call entity/route found; contact enquiries are not a call-center system | NOT IMPLEMENTED |
| Follow-up calendar, reminders, overdue list and history | Enquiry follow-up notes/status exist; no reminder scheduler or separate follow-up record flow found | NOT IMPLEMENTED |
| Student late entry and attendance slip | No receptionist screen or API route found | NOT IMPLEMENTED |
| Student gate pass/staff gate pass and approval inbox | No dedicated Receptionist gate-pass workflow found | NOT IMPLEMENTED |
| Courier/post/parcel register | No dedicated screen/API/model found | NOT IMPLEMENTED |
| Document collection/handover, certificate and ID-card request | No dedicated front-desk screen/API found | NOT IMPLEMENTED |
| Reception complaints/request center | No dedicated receptionist route found | NOT IMPLEMENTED |
| Visitor pass PDF/image download/print | Android QR/token exists; dedicated generated document/print code not found | NOT IMPLEMENTED |
| Visitor photo, ID details, vehicle and accompanying-person capture | Existing visitor schema/UI has basic contact, host, purpose and visitor count only | NOT IMPLEMENTED in current flow |
| Appointment reschedule, end time/location, host approval and holiday/leave availability | Current model/UI has one scheduled time and limited transition states | NOT IMPLEMENTED |

These items are documented as missing; no placeholder feature or elevated Receptionist permission was introduced.

## Platform blockers

- PWA install and workflow were not run in an authenticated school workspace.
- Android emulator/connected device is unavailable (`adb` was not found). A JavaScript export does not verify camera, QR decode, hardware back, keyboard, files or runtime stability.
- Isolated PostgreSQL QA setup is blocked by the unavailable Docker Desktop Linux engine pipe. No test database or real records were touched.
- Cross-portal notification and synchronization workflows need an isolated database and authorized test identities.

