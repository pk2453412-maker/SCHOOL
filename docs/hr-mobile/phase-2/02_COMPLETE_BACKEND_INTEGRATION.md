# 02 — Complete Backend Integration Map (Phase 2)

| Module | Endpoint | HTTP | Mobile Consumer | Status |
| --- | --- | --- | --- | --- |
| HR Workforce Reports | `/api/v1/school/hr/reports` | GET | `useHrReports` → `index`, `reports`, `documents` | **PASS (unit/render)** |
| HR Metadata (Depts/Desigs/Categories) | `/api/v1/school/hr/metadata` | GET | `useHrMetadata` → `departments`, `add-employee`, `lifecycle` | **PASS (unit/render)** |
| Org Chart | `/api/v1/school/hr/organization-chart` | GET | `useHrOrgChart` → `org-chart` | **IMPLEMENTED** |
| Employees Directory & Create | `/api/v1/school/employees` | GET / POST | `useHrEmployees`, `useCreateHrEmployee` | **PASS (unit/render)** |
| Employee Full Profile | `/api/v1/school/employees/[id]` | GET | `employees/[id]` | **EXISTING** |
| Employee Transfer / Promotion | `/api/v1/school/employees/[id]/transfer` | POST | `useTransferEmployee` → `lifecycle` | **IMPLEMENTED** |
| Employee Separation | `/api/v1/school/employees/[id]/separation` | POST | `useInitiateEmployeeSeparation` → `lifecycle` | **IMPLEMENTED** |
| Issue Employee ID Card | `/api/v1/school/employees/[id]/id-card` | POST | `useIssueEmployeeIdCard` → `document-issue` | **IMPLEMENTED** |
| Issue Employee Certificate | `/api/v1/school/employees/[id]/certificates` | POST | `useIssueEmployeeCertificate` → `document-issue` | **IMPLEMENTED** |
| Departments / Designations | `/api/v1/school/departments`, `/designations` | GET / POST | `useCreateDepartment`, `useCreateDesignation` | **PASS (unit/render)** |
| Staff Attendance Dashboard & Register | `/api/v1/school/attendance/{dashboard,employees}` | GET | `useHrAttendanceDashboard`, `useHrEmployeeAttendance` | **PASS (unit/render)** |
| Work Shifts Create & Assign | `/api/v1/school/attendance/shifts` | GET / POST | `useHrShifts`, `useCreateHrShift`, `useAssignHrShift` | **IMPLEMENTED** |
| Attendance Corrections | `/api/v1/school/attendance/corrections`, `/[id]/decide` | GET / POST | `useHrAttendanceCorrections`, `useDecideAttendanceCorrection` | **PASS (unit/render)** |
| Leave Types & Applications Decide | `/api/v1/school/leave/{types,applications,applications/[id]/decide}` | GET / POST | `useHrLeaveTypes`, `useHrLeaveApplications`, `useDecideHrLeave` | **PASS (unit/render)** |
| Onboarding & Task Toggle | `/api/v1/school/hr/onboarding` | GET / PATCH | `hr-onboarding` (reused) | **EXISTING** |
| Recruitment Pipeline & Stage | `/api/v1/school/hr/recruitment/*` | GET / PATCH | `hr-recruitment` (reused) | **EXISTING** |
| Payroll Periods, Runs & Payslips | `/api/v1/school/payroll/{periods,runs/[id]/approve,payslips}` | GET / POST | `payroll` (reused) | **EXISTING** |
| Assets Directory | `/api/v1/school/assets` | GET | `useHrAssets` → `assets` | **IMPLEMENTED** |
| Personal Self-Service | `/api/v1/school/self-service/employee/*` | GET / POST | `(employee)/*` (strictly separated) | **EXISTING** |
