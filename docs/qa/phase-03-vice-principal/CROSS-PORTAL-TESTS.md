# Vice Principal cross-portal workflow checks

| Workflow | Source/UI coverage | Runtime result | Reason / next step |
| --- | --- | --- | --- |
| Teacher submits leave → VP reviews → teacher sees result | VP approval surface and role permissions exist. | BLOCKED | Requires synthetic teacher/VP accounts and isolated DB. |
| Teacher absence → VP assigns substitute → timetable reflects it | Substitution screen, candidate conflict handling, confirmation dialog and POST payload are covered by a component test. | PARTIALLY VERIFIED | Mocked UI contract passes; persisted schedule and recipient sync require DB. |
| Teacher attendance → VP dashboard updates | Dashboard consumes school attendance and timetable services. | BLOCKED | Requires seeded attendance and database comparison. |
| Teacher marks → VP reviews academic report | Read/review APIs and reports surface exist under permitted capabilities. | BLOCKED | Requires a teacher submission and isolated result data. |
| Student request → VP response | Shared task/request surfaces are present according to permission policy. | BLOCKED | No isolated student/VP session or request record. |
| VP forwards a request → Principal receives it | No end-to-end forwarding contract was established by available runtime evidence. | NOT TESTED | Confirm current approval routing behavior with isolated accounts; do not add an authority path without business rule/API evidence. |
| Principal announcement → VP receives notification | VP role does not receive broad communication/announcement grants in the registry. | NOT APPLICABLE to current VP permissions | Keep role boundary; any intended delegated communication requirement needs an established permission contract. |
| VP creates a school-wide meeting | Existing Phase 7 discovery found no leadership PTM scheduling API. | NOT APPLICABLE to existing backend | Do not fabricate a backend mutation. |
| School Admin changes session → VP sees it | Shared session/bootstrap context is present. | BLOCKED | Requires database update and authenticated session refresh. |
| VP updates profile → supported platforms show the change | Shared personal profile routes exist. | BLOCKED | Requires authenticated persistence and cross-platform refresh verification. |

No external email, SMS, WhatsApp or real user notification was sent. No production data was modified.
