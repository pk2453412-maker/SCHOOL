# Cross-portal and cross-platform tests

| Flow | Current code evidence | Result |
|---|---|---|
| Receptionist check-in → host notification → approval | Check-in service exists; live notification/approval chain not verified | BLOCKED |
| Appointment request → host notification → status update | Appointment API exists; no host approval inbox/notification test | BLOCKED |
| Enquiry → admission manager processing/conversion | Shared admissions pages/APIs exist | BLOCKED (DB/auth runtime) |
| Parent pickup request → independent staff release | Guardian and staff checks exist; Android component regression passes | PARTIALLY VERIFIED |
| Visitor record synchronized Website/PWA/Android | Shared API and query invalidation source; no three-platform live test | BLOCKED |
| Courier, complaint, document and late-entry workflows | No receptionist feature found | NOT IMPLEMENTED |
| HR changes reflected in directory | Directory uses shared authorized search; no live cross-portal test | BLOCKED |

