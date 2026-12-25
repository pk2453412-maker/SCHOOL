# Appointment tests

| Check | Evidence | Result |
|---|---|---|
| Host conflict within 30 minutes, same host | Shared domain test and Phase 09 component test | PASS (helper/component) |
| Terminal appointment states do not block | Shared domain test for CANCELLED, NO_SHOW and COMPLETED | PASS (unit) |
| School-local datetime conversion and invalid DST/date rejection | Shared operations tests; Android create request test | PASS (unit/component) |
| API conflict serialization | Advisory transaction lock and scoped query added | PARTIALLY VERIFIED; PostgreSQL concurrency test BLOCKED |
| Confirm / cancel / complete / no-show lifecycle | Phase 09 component test and existing transition contract | PASS (component/domain) |
| Reschedule, duration, meeting location, host approval, leave/holiday availability | Not represented by current appointment model/UI | NOT IMPLEMENTED |

