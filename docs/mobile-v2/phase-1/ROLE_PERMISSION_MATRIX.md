# Role & Permission Matrix (Phase 1)

Derived directly from `apps/mobile/src/permissions/role-capabilities.ts` (`SCHOOL_ROLE_CAPABILITY_MATRIX`) and `apps/mobile/src/navigation/route-policy.ts`. Server-side RBAC in `packages/permissions` and route handlers remain authoritative; the mobile matrix controls authorized navigation visibility and UI affordances.

## Workspace Family Routing (`homeRouteForRole`)
- `ADMIN` -> `/(admin)` (School Admin, Principal, Vice Principal, Academic Director, Exam Controller, Accountant, HR Manager, Receptionist, Admission Manager)
- `TEACHER` -> `/(teacher)` (Teacher, Class Teacher)
- `STUDENT` -> `/(student)` (Student)
- `PARENT` -> `/(parent)` (Parent / Guardian)
- `EMPLOYEE` -> `/(employee)` (Employee, Librarian, Transport Manager, Transport Driver, Bus Attendant, Hostel Warden, Inventory Manager/Clerk, Procurement Manager, Asset Manager)

*Note: Platform Super Admin ERP administration stays web-only and is not exposed in the school mobile app.*

## Complete 22-Role Capability Matrix
| Role Key | Family | Authorized Dashboard | Modules & Navigation Scope | Record-Level Restrictions |
| --- | --- | --- | --- | --- |
| `SCHOOL_ADMIN` | ADMIN | `/(admin)` | Overview, People, Approvals/Tasks, Reports, Operations, More | School-wide non-platform administration |
| `PRINCIPAL` | ADMIN | `/(admin)` | Overview, People, Approvals/Tasks, Reports, More | Multi-branch oversight; direct fee reversal restricted to finance policy |
| `VICE_PRINCIPAL` | ADMIN | `/(admin)` | Overview, People, Approvals/Tasks, Reports, More | Assigned branch oversight |
| `ACADEMIC_DIRECTOR` | ADMIN | `/(admin)` | Overview, People, Reports, More | Curriculum, classes & timetable; payroll & finance denied |
| `EXAMINATION_CONTROLLER` | ADMIN | `/(admin)` | Overview, Reports, More | Exam schedules, moderation & result publication only |
| `ACCOUNTANT` | ADMIN | `/(admin)` | Overview, People, Reports, More | Finance & fee reports only; academic marks mutation denied |
| `HR_MANAGER` | ADMIN | `/(admin)` | Overview, People, Approvals/Tasks, Reports, More | Employee directory, attendance, leave & payroll oversight |
| `RECEPTIONIST` | ADMIN | `/(admin)` | Overview, Operations (`/(admin)/operations`), More | Front desk & gate pass QR check only |
| `ADMISSION_MANAGER` | ADMIN | `/(admin)` | Overview, People, More | Admissions & applicant document review only |
| `TEACHER` | TEACHER | `/(teacher)` | Home, Classes, Attendance, Homework/Tasks, Marks, Lesson Plans, PTM, More | Strictly assigned classes & subjects in current academic session |
| `CLASS_TEACHER` | TEACHER | `/(teacher)` | Home, Classes, Attendance, Homework/Tasks, Marks, PTM, More | Scoped to assigned homeroom section & subjects |
| `STUDENT` | STUDENT | `/(student)` | Home, Classes, Tasks/Homework, Quizzes, Timetable, Results, Attendance, Campus, Docs, Profile | Strictly own student enrollment & published academic records |
| `PARENT` | PARENT | `/(parent)` | Home, Academics, Fees, Leave, PTM Meetings, Messages, Transport/Hostel, Docs, More | Strictly verified linked children (`can_access_academics`, `can_access_fees`) |
| `LIBRARIAN` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Leave + `/(admin)/operations` Library Desk | Own HR self-service + branch library circulation desk |
| `TRANSPORT_MANAGER` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Leave + `/(admin)/operations` Transport Desk | Own HR self-service + assigned branch routes/trips |
| `TRANSPORT_DRIVER` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Tasks, Leave | Strictly own employee self-service records |
| `BUS_ATTENDANT` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Tasks, Leave | Strictly own employee self-service records |
| `HOSTEL_WARDEN` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Leave + `/(admin)/operations` Hostel Desk | Own HR self-service + branch hostel supervision |
| `INVENTORY_MANAGER` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Leave + `/(admin)/operations` Inventory Desk | Own HR self-service + branch stock balances |
| `INVENTORY_CLERK` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Tasks, Leave | Strictly own employee self-service records |
| `PROCUREMENT_MANAGER` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Tasks, Leave | Own HR self-service unless admin desk granted |
| `ASSET_MANAGER` | EMPLOYEE | `/(employee)` | Employee Home, Attendance, Tasks, Leave, Assets | Own HR self-service + assigned asset tracking |
| `EMPLOYEE` | EMPLOYEE | `/(employee)` | Home, Attendance, Leave/Requests, Tasks, Payslips, Assets, Docs, Profile | Strictly own employee profile, attendance & payroll PDFs |
