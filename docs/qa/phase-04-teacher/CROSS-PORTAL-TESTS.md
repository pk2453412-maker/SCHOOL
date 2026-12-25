# Teacher cross-portal and platform workflows

| Workflow | Status | Exact blocker / evidence needed |
| --- | --- | --- |
| Teacher creates homework → Student submits on Android → Teacher reviews | BLOCKED | Isolated PostgreSQL, object storage and authenticated Teacher/Student sessions. |
| Teacher marks attendance → Parent sees it → Principal totals refresh | BLOCKED | Multi-role test data and database-backed portal sessions. |
| Teacher drafts marks on web → resumes Android → report updates | BLOCKED | Test database and cross-platform authenticated sessions. |
| Teacher leave request → approver decision → Teacher status/balance refresh | BLOCKED | Isolated HR/leave data and approver account. |
| Admin class assignment → Teacher dashboard refresh | BLOCKED | Database-backed assignment mutation and sessions. |
| Vice Principal substitute assignment → Teacher timetable refresh | BLOCKED | Database-backed schedule records and role sessions. |
| Teacher material publish → Student download | BLOCKED | Test storage and Student account. |
| Teacher notice → intended recipients | BLOCKED | Isolated notification infrastructure; no real messages were sent. |
| Synthetic payslip generation → Teacher download | NOT TESTED | Payroll fixtures and document runtime not provisioned. |
| Approved profile correction → all platforms | BLOCKED | Approval workflow fixtures and multi-platform sessions. |

No real email, SMS, WhatsApp, push, payment or production data operation was used as evidence.
