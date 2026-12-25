# Student cross-portal and platform workflows

| Workflow | Status | Exact blocker / evidence needed |
| --- | --- | --- |
| Teacher publishes homework → Student submits → Teacher evaluates → Parent sees result | BLOCKED | Docker engine unavailable; requires isolated DB, storage and authorized role accounts. |
| Teacher attendance update → Student/Parent views → correction approval | BLOCKED | Multi-role attendance/correction records in test DB. |
| Teacher marks → authorized publication → Student/Parent report | BLOCKED | Isolated examination and approval data. |
| Accountant payment → Student/Parent receipt and balance | BLOCKED | Isolated ledger and sandbox payment provider. |
| Student leave/request → approver status update | BLOCKED | Request and approver roles need DB-backed test sessions. |
| Timetable/material/library/transport changes → Student mobile refresh | BLOCKED | Requires test records and authenticated API runtime. |
| Student profile correction → school approval | BLOCKED | Requires profile approval workflow and synthetic records. |
| Multi-school branding and document context | NOT TESTED end to end | Two isolated school accounts and authenticated browser/device required. |

No real communication, payment, or production data operation was used as evidence.
