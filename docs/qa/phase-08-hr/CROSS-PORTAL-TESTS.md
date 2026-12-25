# Cross-portal and cross-platform tests

| Workflow | Current evidence | Status |
| --- | --- | --- |
| Create employee → role profile/portal | Domain and component tests only | DB/portal sync blocked |
| Employee leave → HR approval → balance | Existing UI/domain source | DB journey blocked |
| Attendance → employee history/dashboard/payroll | Date, pagination and mobile screen regressions | Cross-role DB synchronization blocked |
| Salary structure → payroll → approval → payslip | Payroll domain fixtures and PDF rendering | DB/accounting lifecycle blocked |
| ID card/certificate → employee download | Synthetic PDF generation | Protected download/device journey blocked |
| Transfer/exit → historical records | Lifecycle state-machine tests; branch transfer now requires a destination and the mobile request includes the selected authorized branch | DB history and branch effects blocked |
| Website create ↔ PWA/Android display | Shared API/source map | Authenticated synchronization blocked |

No real emails, SMS, WhatsApp, push notifications or payments were sent. No real employee was transferred or deactivated.
