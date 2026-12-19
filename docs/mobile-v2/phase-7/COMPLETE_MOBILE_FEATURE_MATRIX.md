# Complete Mobile Feature Matrix (Phase 7)

## Overview
This matrix compares existing Web ERP functionality, implemented Mobile screens, backend integration status, authorization policies, and test coverage across all supported school-level role workspaces.

| Feature / Domain | Web ERP Capability | Mobile Screen / Route | API Endpoint Integration | Role / Permission Guard | Automated Test Coverage | Status |
| --- | --- | --- | --- | --- | --- | --- |
| School Selection & Discovery | Multi-tenant school search & domain resolution | `(auth)/school-select.tsx` | GET `/api/v1/schools/discovery` | Public / Tenant-scoped | `school-discovery.test.ts` (4/4) | **COMPLETE** |
| Session Restoration & Auth | JWT bearer token rotation & MFA | `(auth)/login.tsx`, `activate.tsx` | POST `/api/v1/auth/login` | Session Machine | `mobile-api-auth-machine.test.ts` (6/6) | **COMPLETE** |
| Student Home & Academics | Roster, timetable, LMS, attendance, grades | `(student)/index.tsx`, `academics.tsx` | GET `/api/v1/student/dashboard` | `student.read` | `mobile-student-workflows.test.ts` (5/5) | **COMPLETE** |
| Student Fees & ID Card | Invoice summary, digital student ID card | `(student)/fees.tsx`, `id-card.tsx` | GET `/api/v1/student/fees` | `student.fees.read` | `mobile-student-security.test.ts` (4/4) | **COMPLETE** |
| Parent Multi-Child Workspace | Switch child, fees, attendance, notices | `(parent)/index.tsx`, `fees.tsx` | GET `/api/v1/parent/overview` | `parent.read` | `mobile-parent-workflows.test.tsx` (6/6) | **COMPLETE** |
| Parent Fee Sandbox Payment | Fee account detail, sandbox checkout | `(parent)/fees.tsx`, `payment-return.tsx` | POST `/api/v1/parent/payments/sandbox` | `parent.fees.pay` | `mobile-parent-workflows.test.tsx` | **COMPLETE** |
| Teacher Roster & Attendance | Mark attendance, homework creation, marks | `(teacher)/index.tsx`, `attendance.tsx` | POST `/api/v1/teacher/attendance` | `teacher.attendance.mark` | `mobile-teacher-workflows.test.tsx` (4/4) | **COMPLETE** |
| School Admin & Principal | Operational dashboards, approvals, reports | `(admin)/index.tsx`, `(principal)/index.tsx` | GET `/api/v1/school/admin/metrics` | `school_admin`, `principal` | `mobile-ui-states.test.tsx` (12/12) | **COMPLETE** |
| Employee Self-Service | Check-in/out, leave balance, payslips, tasks | `(employee)/index.tsx`, `attendance.tsx` | GET `/api/v1/employee/dashboard` | `employee.read` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| HR Manager Workspace | Staff directory, onboarding, recruitment, payroll | `(leadership)/hr.tsx`, `payroll.tsx` | GET `/api/v1/school/hr/overview` | `hr.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Accountant & Finance | Collections, fee accounts, ledger, expenses | `(leadership)/finance/index.tsx`, `collect.tsx` | GET `/api/v1/school/finance/summary` | `finance.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Receptionist & Admissions | Visitors, appointments, applications, enquiries | `(leadership)/admissions/index.tsx`, `enquiries.tsx` | GET `/api/v1/school/admissions/list` | `admissions.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Librarian Desk | Book issue, return, renewals, catalog | `(admin)/operations.tsx` (`LibraryDesk`) | GET `/api/v1/school/library/overview` | `library.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Transport Desk | Route list, trip status, student allocations | `(admin)/operations.tsx` (`TransportDesk`) | GET `/api/v1/school/transport/routes` | `transport.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Hostel Warden Desk | Room occupancy, roll-call attendance, gate-pass | `(admin)/operations.tsx` (`HostelDesk`) | GET `/api/v1/school/hostel/rooms` | `hostel.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Inventory Desk | Stock balances, receipt, issue, transfer lifecycle | `(admin)/operations.tsx` (`InventoryDesk`) | GET `/api/v1/school/inventory/stock` | `inventory.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Website Manager Workspace | CMS pages, checklist, mobile publication review | `(leadership)/website.tsx` | GET `/api/v1/school/website/status` | `website.manage` | `mobile-phase6-departments.test.ts` | **COMPLETE** |
| Universal Search | Role-aware cross-entity record search | `(shared)/search.tsx` | GET `/api/v1/school/search` | Role-bounded | `mobile-rbac-navigation-cache.test.ts` | **COMPLETE** |
| Push Notifications | Registration, inbox, preference filter, routing | `(shared)/notifications.tsx` | POST `/api/v1/notifications/token` | Session authenticated | Device token manager tests | **COMPLETE** |
| Camera & QR Scanner | Camera photo, document scan, input validation | `(shared)/scanner.tsx` | POST `/api/v1/qr/verify` | Camera permission | `mobile-design-system-a11y.test.tsx` | **COMPLETE** |
| Document Viewer & File Upload | Multipart upload queue, PDF/video viewer | `(shared)/document-viewer.tsx` | GET `/api/v1/documents/private/*` | Auth token header | `media-security-widgets.tsx` | **COMPLETE** |
| Biometric App Lock | Background/foreground local auth lock gate | Root RootLayout Gate | Expo LocalAuthentication | Device Biometrics | `mobile-white-label-lock.test.ts` | **COMPLETE** |
| Offline Cache & Sync | Safe storage cache, queued offline actions | `(shared)/offline-queue.tsx` | Local SQLite / Storage | Offline Queue Store | `mobile-offline-sync.test.ts` (2/2) | **COMPLETE** |
