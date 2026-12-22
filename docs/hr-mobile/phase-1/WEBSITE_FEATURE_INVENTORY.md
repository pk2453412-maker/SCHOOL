# HR Website Portal Feature Inventory (Phase 1)

**Source Audit Date:** 2026-12-21  
**Scope:** Authorized HR, Employee, Attendance, Leave, Payroll, Assets, ID Cards & Certificates routes inside `apps/web/src/app/(portal)/portal/`.

| # | Module | Website Route | Backend API | Mobile Route / Screen | Phase 1 Status | Remaining Phase 2 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | HR Dashboard | `/portal/hr` | `GET /api/v1/school/hr/reports`, `/attendance/dashboard` | `/(hr)/index` | **IMPLEMENTED** | Live QA run w/ seeded HR metrics |
| 2 | Employee Directory | `/portal/employees` | `GET /api/v1/school/employees` | `/(hr)/employees` | **IMPLEMENTED** | Pagination load-more & extra filters |
| 3 | Employee Profile | `/portal/employees/[employeeId]` | `GET /api/v1/school/employees/[id]` | `/(leadership)/employees/[id]` (reused) | **EXISTING** | Add edit tabs, leave/attendance history tabs |
| 4 | Add Employee | `/portal/employees/new` | `POST /api/v1/school/employees` | `/(hr)/add-employee` (3-step wizard) | **IMPLEMENTED** | Photo/doc upload & ERP invite step |
| 5 | Departments | `/portal/hr/departments` | `GET/POST /api/v1/school/departments` | `/(hr)/departments` (Dept tab) | **IMPLEMENTED** | Edit/head assignment UI |
| 6 | Designations | `/portal/hr/designations` | `GET/POST/PATCH /api/v1/school/designations` | `/(hr)/departments` (Desig tab) | **IMPLEMENTED** | Edit designation UI |
| 7 | Org Chart | `/portal/hr/organization-chart` | `GET /api/v1/school/hr/organization-chart` | Not yet wired | **REQUIRES PHASE 2** | Hierarchy viewer screen |
| 8 | Employee Attendance | `/portal/attendance/employees` | `GET /api/v1/school/attendance/employees` | `/(hr)/attendance` | **IMPLEMENTED** | Monthly calendar view & punch audit detail |
| 9 | Attendance Corrections | `/portal/attendance/corrections` | `GET/POST /api/v1/school/attendance/corrections` | `/(hr)/approvals` (Corrections tab) | **IMPLEMENTED** | Attachment preview |
| 10 | Shift Management | `/portal/attendance/policies` | `GET/POST /api/v1/school/attendance/shifts` | `/(hr)/shifts` | **IMPLEMENTED** | Assign shift to employee/department |
| 11 | Leave Management | `/portal/leave` | `GET /api/v1/school/leave/applications`, `/leave/types` | `/(hr)/leave` + `/(hr)/approvals` | **IMPLEMENTED** | Balance adjustment & leave calendar |
| 12 | Payroll | `/portal/payroll/*` (13 pages) | `GET/POST /api/v1/school/payroll/*` | `/(leadership)/payroll` (reused) | **EXISTING** | Salary structure/advance/loan screens |
| 13 | Compensation & Salary Structures | `/portal/hr/compensation`, `/salary-structures` | `/api/v1/school/employees/[id]/compensation` | Web ERP only | **REQUIRES PHASE 2** | Mobile read/assign views |
| 14 | Onboarding | `/portal/hr/onboarding` | `GET/PATCH /api/v1/school/hr/onboarding` | `/(leadership)/hr-onboarding` (reused) | **EXISTING** | New onboarding trigger |
| 15 | Recruitment | `/portal/hr/recruitment` | `/api/v1/school/hr/recruitment/*` | `/(leadership)/hr-recruitment` (reused) | **EXISTING** | Create vacancy & interview scheduler |
| 16 | Transfers / Promotions | `/portal/hr/transfers`, `/promotions` | `POST /api/v1/school/employees/[id]/transfer` | Web ERP only | **REQUIRES PHASE 2** | Mobile transfer/promotion workflow |
| 17 | Contracts | `/portal/hr/contracts` | `/api/v1/school/employees/[id]/contracts` | Expiring alerts on `/(hr)/reports` | **PARTIAL** | Contract detail & renewal |
| 18 | Separation / Exit | `/portal/hr/separation` | `POST /api/v1/school/employees/[id]/separation` | Web ERP only | **REQUIRES PHASE 2** | Resignation & clearance checklist |
| 19 | Performance | `/portal/hr/performance` | `/api/v1/school/employees/[id]/performance` | Web ERP only | **REQUIRES PHASE 2** | Review cycle & feedback UI |
| 20 | Training | `/portal/hr/training` | `/api/v1/school/employees/[id]/training` | Web ERP only | **REQUIRES PHASE 2** | Training records UI |
| 21 | Documents | `/portal/employees/[id]` | `/api/v1/school/employees/[id]/documents` | `/(hr)/documents` + employee profile | **PARTIAL** | Native upload/camera & verify action |
| 22 | Employee ID Cards | `/portal/hr/id-cards` | `POST /api/v1/school/employees/[id]/id-card` | `/(hr)/documents` → Web ERP link | **PARTIAL** | Native preview & single issuance |
| 23 | Employee Certificates | `/portal/hr/certificates` | `POST /api/v1/school/employees/[id]/certificates` | `/(hr)/documents` → Web ERP link | **PARTIAL** | Native template picker & issuance |
| 24 | Employee Assets | `/portal/assets` | `GET/POST /api/v1/school/assets` | `/(hr)/assets` | **IMPLEMENTED** | Issue/return asset bottom sheet |
| 25 | HR Reports & Exports | `/portal/hr/reports`, `/exports`, `/import` | `GET /api/v1/school/hr/reports`, `/employees/export` | `/(hr)/reports` | **IMPLEMENTED** | Native share/export download |
| 26 | Staff Notices / Communication | `/portal/notices` | Notices API | `/(leadership)/notices` (reused) | **EXISTING** | Department announcement filters |
| 27 | Personal Employee Services | `/portal/employee/*` (8 pages) | `/api/v1/school/self-service/employee/*` | `/(hr)/more` → `/(employee)/*` | **IMPLEMENTED** | Separated from HR admin |
| 28 | HR Settings | `/portal/hr/settings` | `GET/PATCH /api/v1/school/hr/metadata` | Web ERP only | **REQUIRES PHASE 2** | Employee numbering config view |
