# Complete mobile API matrix (Phase 6 additions)

All paths are under `/api/v1/school`. The backend enforces school/branch scope, role permissions, validation and audit records. Mobile passes the authenticated session context.

| Area | Method & route | Purpose | Permission / validation |
| --- | --- | --- | --- |
| Library | GET `/library/overview` | Metrics | Library view permission; school scope |
| Library | GET `/library/libraries`, `/books`, `/members`, `/copies` | Lookups | Query filters, pagination |
| Library | POST `/library/loans/issue` | Issue copy | Backend eligibility/limits |
| Library | POST `/library/loans/return-by-barcode` | Return | Barcode/copy condition validation |
| Library | GET `/library/loans?status=ACTIVE` | Active loans | School scope |
| Library | POST `/library/loans/{id}/renew` | Renew | Policy check |
| Library | GET `/library/reservations` | Requests | School scope |
| Transport | GET `/transport/vehicles`, `/routes`, `/allocations`, `/trips` | Directory/operations | View permissions |
| Transport | PATCH `/transport/trips/{id}/status` | Trip transition | `transport.manage_trips`; valid transition |
| Transport | POST `/transport/trips/{id}/passengers` | Board/drop event | Trip roster validation |
| Transport | POST `/transport/allocations` | Assign student | Capacity/branch/enrollment validation |
| Transport | POST `/transport/allocations/{id}/cancel` | Cancel assignment | Active allocation check |
| Hostel | GET `/hostel/overview`, `/hostels`, `/rooms`, `/allocations`, `/attendance`, `/leave-requests` | Directory/ops | Hostel view permissions |
| Hostel | POST `/hostel/allocations/{id}/checkout` | Checkout | Active resident check |
| Hostel | POST `/hostel/attendance` | Roll call | Valid attendance status |
| Hostel | PATCH `/hostel/leave-requests/{id}` | Approve/reject | Authorized reviewer |
| Inventory | GET `/inventory/balances`, `/items`, `/requests`, `/movements` | Directory | Inventory view permissions |
| Inventory | POST `/inventory/stock-movements` | Receipt | Server quantity validation, audit |
| Inventory | POST `/inventory/requests` | Issue request | Item/qty validation |
| Inventory | PATCH `/inventory/requests/{id}` | Approve/reject | Authorized approval, audit |
| Reception | GET/POST `/front-office/visitors`; PATCH `/front-office/visitors/{id}` | Visitor check-in/out | Idempotency key, school scope |
| Reception | GET/POST `/front-office/appointments`; PATCH `/front-office/appointments/{id}` | Schedule/cancel | Host validation |
| HR | GET `/hr/onboarding` | Summary | `school.hr.view` |
| HR | GET `/hr/recruitment/dashboard`, `/requisitions`, `/candidates` | Recruitment | `school.hr.view` |
| Payroll | GET `/payroll/periods`, `/payroll/runs/{id}`, POST `/payroll/runs/{id}/...` | Review/approve/payslip | `school.payroll.view` + action permissions; no disbursement |
| Finance | GET `/finance/reports` | Reports | `school.finance.reports.view`/analytics |
| Admissions | GET/PATCH `/cms/admission-enquiries` | Follow-up pipeline | Admissions permissions |
| Website | GET `/website/overview`, `/website/pages` + review action | Website status | Website permissions |

Full route-level endpoint discovery for all screens is in `MOBILE_ROUTE_INVENTORY.json`. Connected API execution status: **not run** (see `REMAINING_BLOCKERS.md`).
