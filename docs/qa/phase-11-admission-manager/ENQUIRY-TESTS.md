# Admission enquiry tests

| Case | Result | Evidence / limit |
|---|---|---|
| Public enquiry submission endpoint and reference allocation | Source found | Requires isolated DB to execute. |
| Staff enquiry list/create/status update | Source found | Web CMS route/API; no authenticated runtime. |
| Branch-scoped enquiry listing and status update | Fixed in source | Branch filter now follows authorization scope; no DB test. |
| Android enquiry list/status advancement | Existing screen found | Route component and role permission source reviewed; no emulator. |
| Duplicate enquiry prevention | Partial | Internal create has a duplicate check; full public/internal conversion/history workflow is not verified. |
| Follow-up date, calendar, callback reminders, assignment/history | Not found as a complete workflow | Do not infer from status/follow-up text fields. |

No synthetic enquiry was inserted in a database during this run.
