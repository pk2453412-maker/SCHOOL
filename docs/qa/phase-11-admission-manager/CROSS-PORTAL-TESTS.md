# Cross-portal tests

| Workflow | Result |
|---|---|
| Reception/front desk enquiry appears for Admission Manager | Shared API/source path found; DB runtime blocked |
| Public application appears in staff list | Same tenant model/service source found; API integration blocked |
| Review action and public status tracker state | Source paths found; not executed end-to-end |
| Conversion creates student/admission/enrollment and guardian relationship | Source path found; no isolated record comparison |
| Same-branch application review/download | Branch filter added; no authenticated branch test |
| Website → PWA → Android data refresh | Shared API routes found; runtime sync not observed |
| Sibling association and account reuse | Not implemented/verified |

No cross-portal writes were performed against production or a real school.
