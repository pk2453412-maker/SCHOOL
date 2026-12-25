# Platform comparison

The PWA uses the web application routes and service-worker/manifest infrastructure. Android has a separate Expo route set. The table describes code presence; runtime synchronization was blocked.

| Feature | Website | PWA | Android | Expected support | Issue / fix | Retest |
|---|---|---|---|---|---|---|
| Dashboard and front desk | Front Office page and shared overview | Same web routes | Dashboard, More | Supported surfaces | No live DB data comparison available | Source + mobile tests only |
| Visitor check-in / checkout | Yes | Same web | Yes | All surfaces | Existing duplicate protection retained | Mobile regression passed; web lint passed |
| Visitor QR pass | Opaque token surfaced; no printable doc | Same web | QR display and scan | Existing token flow | PDF, image download and print not found | Mobile source test passed; device decode not run |
| Appointment create | Yes | Same web | Yes | All surfaces | Local wall time now converted in school timezone | 9 mobile tests and helper tests passed |
| Host appointment conflict | Client warning before; server guard now added | Server API shared | Client warning + server API | All surfaces/API | Per-school/host advisory lock plus 30-minute query | Helper + client tests passed; DB concurrency test blocked |
| Appointment status | Confirm/cancel/complete/no-show | Same web | Confirm/cancel/complete/no-show | Existing lifecycle | Reschedule and host-side approval inbox not found | Existing mobile regression passed |
| Admission enquiry | Shared admissions pages/APIs | Same web | Enquiries | Existing shared module | No cross-portal live sync proof | Mobile unit regression passed |
| Follow-up and calls | Shared admissions/contact pages | Same web | Notes/status and contact enquiry path | Existing limited functions | No full callback/call-center workflow found | Partial unit coverage only |
| Early pickup | Request list, staff release/reject | Same web | Pickup releases | Supported in existing scope | Guardian consent and independent staff identity checks retained | Mobile safety regression passed |
| Courier/documents/complaints | No dedicated Front Office flow found | Same web | No dedicated route found | Not implemented as receptionist features | No dummy features added | Not applicable |
| School date and time | Appointment/found-property forms | Same web | Appointment input and display | School-local time | Fixed device-timezone conversion and Today filter | Helper + mobile create test passed |

**Platform status:** Website source/lint checked; PWA runtime blocked; Android tests/typecheck/export cover JS bundle only. No authenticated browser or emulator session was available, so end-to-end platform parity is **PARTIALLY VERIFIED**.

