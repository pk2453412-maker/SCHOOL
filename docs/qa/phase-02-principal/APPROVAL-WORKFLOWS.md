# Principal approval workflow audit

## Workflow scope

The Principal inventory includes the role-authorized modules and routes from the repository registry. Approval-related scope includes leave, attendance corrections, student/staff requests, document/certificate requests, academic/examination/result approvals and expenses where existing permissions allow them. This list does not grant new permissions or change approval hierarchy.

## Verification results

| Workflow stage | Status | Evidence / blocker |
| --- | --- | --- |
| Request creation by teacher, staff, student or other authorized role | BLOCKED | Requires an isolated database and authenticated test accounts; no synthetic records were created. |
| Principal request visibility and applicant/document details | BLOCKED | Requires seeded records and a live Principal session. |
| Approve, reject or request correction with remarks | BLOCKED | Database-backed approval and role-specific UI actions were not exercised. |
| Persisted status, applicant notification and approval history | BLOCKED | Isolated PostgreSQL/Redis services were unavailable; no status transition or message was sent. |
| Pending count refresh and duplicate-processing protection | BLOCKED | Requires integration/runtime execution across request and dashboard APIs. |

## Safety and business rules

No production records were modified, and no real messages were sent. No approval hierarchy or permissions were changed. The dashboard work in this phase only corrects overview metrics and upcoming-exam selection; it does not claim approval workflow completion.

## Follow-up evidence required

With the isolated QA stack available, create synthetic requests for each applicable Principal workflow and verify the full submit → review → decision → applicant status/notification → history path, including duplicate submission/processing behavior and dashboard pending counts.
