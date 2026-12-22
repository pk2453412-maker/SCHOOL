# 07 — Connected ERP Workflows (Phase 02)

The School Owner workspace integrates cleanly with existing mobile workspaces without duplicating business logic or creating separate per-role APKs:

| Owner Entry | Connected Route | Underlying ERP Module | Write/Read Mode |
| --- | --- | --- | --- |
| Home `Pending Approvals` / More `Approvals` | `/(admin)/approvals` | Leave & attendance corrections | Existing approval actions |
| Home `Students` / `Staff` / More `Students & Directory` | `/(admin)/people` | Students & employees directory | Existing read/search |
| Home `Finance` / `Collect Fee` / `Expense Approvals` / `Financial Reports` | `/(leadership)/finance/{collect,expenses,reports}` | Accountant & Finance Engine | Permission-gated existing workflows |
| Finance `Overdue` invoice row | `/(leadership)/finance/ledger/[studentId]` | Student fee ledger | Existing read-only ledger drill-down |
| Home `Admissions` / More `Admissions` | `/(leadership)/admissions` | Admissions pipeline | Existing permission-gated workflow |
| More `Employees & HR` / Alerts contract row | `/(leadership)/hr` | HR workspace & expiring contracts | Existing permission-gated workflow |
| More `Payroll` | `/(leadership)/payroll` | Payroll runs & summary | Existing permission-gated workflow |
| More `Academics` / `Examinations` | `/(leadership)/academics`, `/(leadership)/examinations` | Academic oversight | Existing permission-gated workflow |
| More `Campus Operations` | `/(leadership)/operations` | Transport / Hostel / Inventory / Reception | Existing permission-gated desk |
| More `Announcements` / `Calendar` / `School Website` | `/(leadership)/notices`, `/(leadership)/calendar`, `/(leadership)/website` | Comms & school site | Existing permission-gated workflows |
| Reports `Saved Reports` | `/(admin)/reports` | School reports | Existing permission-gated reports |
| More `My Workspace` (conditional) | `/(employee)/{attendance,leave,payslips,documents,assets}` | Employee Self-Service | Shown **only** when `bootstrap.workspaces.identities.employee` is non-null |
| Shared chrome | `/(shared)/{notifications,settings,security,requests}` | Notifications, settings, security, support | Existing shared routes |

No marketing site, Sales CRM, Teacher, Student, Parent, Librarian, HR, Accountant, or Principal workspace code was redesigned.
