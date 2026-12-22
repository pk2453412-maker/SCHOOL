# 02 — Final Website & Mobile Feature Parity Matrix (Phase 3)

| Module | Website Route | Mobile Screen | Backend API | Test / Status |
| --- | --- | --- | --- | --- |
| HR Dashboard | `/portal/hr` | `/(hr)/index` | `GET /hr/reports`, `/attendance/dashboard` | **PASS** (render + API contract) |
| Employee Directory | `/portal/employees` | `/(hr)/employees` | `GET /employees` | **PASS** |
| Employee Profile | `/portal/employees/[id]` | `/(leadership)/employees/[id]` | `GET /employees/[id]` | **PASS** (+ HR quick actions) |
| Add Employee (Wizard) | `/portal/employees/new` | `/(hr)/add-employee` | `POST /employees` | **FIXED & RETESTED** (`employmentTypes` aligned) |
| Departments & Designations | `/portal/hr/departments`, `/designations` | `/(hr)/departments` | `GET/POST /departments`, `/designations` | **PASS** |
| Organization Chart | `/portal/hr/organization-chart` | `/(hr)/org-chart` | `GET /hr/organization-chart` | **PASS** (render) |
| Staff Attendance Register | `/portal/attendance/employees` | `/(hr)/attendance` | `GET /attendance/employees` | **PASS** |
| Shift Create & Assign | `/portal/attendance/policies` | `/(hr)/shifts` | `GET/POST /attendance/shifts` | **FIXED & RETESTED** (`HH:MM` + `mode: ASSIGN`) |
| Approval Center (Leave + Corrections) | `/portal/leave`, `/attendance/corrections` | `/(hr)/approvals` | `GET/POST /leave/*`, `/corrections/*` | **PASS** |
| Leave Management | `/portal/leave` | `/(hr)/leave` | `GET /leave/types`, `/applications` | **PASS** |
| Payroll Runs & Payslips | `/portal/payroll/*` | `/(leadership)/payroll` | `GET/POST /payroll/*` | **FIXED & RETESTED** (BigInt precision) |
| Onboarding Checklist | `/portal/hr/onboarding` | `/(leadership)/hr-onboarding` | `GET/PATCH /hr/onboarding` | **EXISTING** |
| Recruitment Pipeline | `/portal/hr/recruitment` | `/(leadership)/hr-recruitment` | `GET/PATCH /hr/recruitment/*` | **EXISTING** |
| Transfer / Promotion / Separation | `/portal/hr/transfers`, `/separation` | `/(hr)/lifecycle` | `POST /transfer`, `/separation` | **FIXED & RETESTED** (`separationTypes` aligned) |
| ID Cards & Certificates Issuance | `/portal/hr/id-cards`, `/certificates` | `/(hr)/document-issue` + `documents` | `POST /id-card`, `/certificates` | **FIXED & RETESTED** (`certificateTypes` aligned); PDF QR placeholder noted |
| Employee Assets | `/portal/assets` | `/(hr)/assets` | `GET /assets` | **PASS** (render) |
| HR Reports & Analytics | `/portal/hr/reports` | `/(hr)/reports` | `GET /hr/reports` | **PASS** (render; statutory exports → Web ERP) |
| Staff Notices | `/portal/notices` | `/(leadership)/notices` | Notices API | **EXISTING** |
| Personal Employee Services | `/portal/employee/*` | `/(hr)/more` → `/(employee)/*` | `/self-service/employee/*` | **PASS** (strictly separated) |
| Compensation / Performance / Training / Settings | Web ERP pages | Web ERP only | Backend routes exist | **PARTIAL (Web ERP only)** |
