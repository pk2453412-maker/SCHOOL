# Phase 12 Website-to-Mobile Feature Mapping

Every Hostel Warden feature in the web portal (`apps/web/src/features/operations/HostelWardenWorkspace.tsx`, `apps/web/src/app/(portal)/portal/hostel/*`) and linked cross-role views is mapped below to its native mobile / PWA screen and shared backend service.

| Website Module / Route | Mobile Route & Component | Shared Backend Service / Endpoint | Parity Status |
|---|---|---|---|
| `/portal/hostel` (Dashboard Home) | `/(roles)/hostel` → `HostelHomeScreen` | `GET /api/v1/school/hostel/workspace` | Implemented & Verified |
| `/portal/hostel/hostels` & Buildings | `/(roles)/hostel-buildings` → `HostelRoomsHubScreen("buildings")` | `POST /api/v1/school/hostel/workspace/facilities` | Implemented & Verified |
| Floor Management | `/(roles)/hostel-floors` → `HostelRoomsHubScreen("floors")` | `POST /api/v1/school/hostel/workspace/facilities` | Implemented & Verified |
| `/portal/hostel/rooms` & Visual Beds | `/(roles)/hostel-rooms`, `/(roles)/hostel-room-detail` | `POST /api/v1/school/hostel/rooms`, `facilities` | Implemented & Verified |
| `/portal/hostel/residents` Allocation | `/(roles)/hostel-allocate` → `HostelAdmissionsScreen("allocate")` | `POST /api/v1/school/hostel/allocations` | Implemented & Verified |
| Check-in & Permanent Checkout | `/(roles)/hostel-allocate`, `HostelAdmissionsScreen` Sheet | `POST /api/v1/school/hostel/workspace/resident` | Implemented & Verified |
| Room & Bed Transfers (Temp/Perm) | `/(roles)/hostel-transfers` → `HostelAdmissionsScreen("transfers")` | `POST /api/v1/school/hostel/workspace/resident` (`TRANSFER`) | Implemented & Verified |
| Resident Directory & 13-domain Profile | `/(roles)/hostel-students`, `/(roles)/hostel-student-profile` | `GET /api/v1/school/hostel/workspace` + `integrations` | Implemented & Verified |
| Daily Attendance (Morning..Special) | `/(roles)/hostel-attendance` → `HostelAttendanceModuleScreen("daily")` | `POST /api/v1/school/hostel/workspace/attendance` | Implemented & Verified |
| Night Roll Call Stepper | `/(roles)/hostel-night-rollcall` → `HostelAttendanceModuleScreen("night-rollcall")` | `saveHostelSession` + `computeNightRollCallSummary` | Implemented & Verified |
| QR Student & Pass Scanner | `/(roles)/hostel-qr-scan` → `HostelScanner` (`expo-camera`) | `POST /api/v1/school/hostel/workspace/student-card` | Implemented & Verified |
| Absence & Overdue Exception Center | `/(roles)/hostel-exceptions` → `HostelAttendanceModuleScreen("exceptions")` | `ATTENDANCE_EXCEPTION` + `RETURN` gate pass | Implemented & Verified |
| `/portal/hostel/leave` Leave Management | `/(roles)/hostel-requests?focus=leaves` | `POST /api/v1/school/hostel/leave-requests`, `leave-revise` | Implemented & Verified |
| Guardian Consent / Parent Approval | `/portal/parent/hostel` & `/(parent)/transport-hostel` | `POST /api/v1/school/self-service/parent/hostel/consent` | Implemented & Verified |
| `/portal/hostel/gate-passes` Outpass & Return | `/(roles)/hostel-requests?focus=outpasses` | `POST /api/v1/school/hostel/gate-passes` | Implemented & Verified |
| Guardian Handover Verification | `/(roles)/hostel-requests` Handover Sheet | `gate-passes` `RELEASE` + `validateGuardianHandover` | Implemented & Verified |
| Visitor Management & Pass | `/(roles)/hostel-visitors` → `HostelRequestsModuleScreen("visitors")` | `HOSTEL_WORKSPACE` (`VISITOR`, `CHECK_IN`, `CHECK_OUT`) | Implemented & Verified |
| Mess Forecast, Food Menu & Meals | `/(roles)/hostel-mess` → `HostelOperationsPart1("mess")` | `HOSTEL_WORKSPACE` (`MENU`, `MEAL`) + `messSummary` | Implemented & Verified |
| Hostel Fees (Read-Only + Query) | `/(roles)/hostel-fees` → `HostelOperationsPart1("fees")` | `GET /api/v1/school/hostel/workspace/integrations` + `FEE_QUERY` | Implemented & Verified |
| Room Inspections & Housekeeping | `/(roles)/hostel-inspections`, `/(roles)/hostel-housekeeping` | `HOSTEL_WORKSPACE` (`INSPECTION`, `HOUSEKEEPING`) | Implemented & Verified |
| Maintenance & Room Clearance Gate | `/(roles)/hostel-maintenance` → `HostelOperationsPart1("maintenance")` | `HOSTEL_WORKSPACE` (`MAINTENANCE`) + `room-status` | Implemented & Verified |
| Central Inventory Requests | `/(roles)/hostel-inventory` → `HostelOperationsPart1("inventory")` | `POST /api/v1/school/inventory/requests` | Implemented & Verified |
| Confidential Complaints & Escalation | `/(roles)/hostel-safety?focus=complaints` | `HOSTEL_WORKSPACE` (`COMPLAINT`, `ESCALATE`) | Implemented & Verified |
| Discipline & Restricted Welfare/Medical | `/(roles)/hostel-safety?focus=discipline|welfare` | `HOSTEL_WORKSPACE` (`DISCIPLINE`, `WELFARE`) | Implemented & Verified |
| Emergency Center & Resident List | `/(roles)/hostel-safety?focus=emergency` | `HOSTEL_WORKSPACE` (`EMERGENCY`, `ACKNOWLEDGE`, `RESOLVE`) | Implemented & Verified |
| Staff Duties & Night Shift Handover | `/(roles)/hostel-staff` → `HostelOperationsPart2("staff")` | `HOSTEL_WORKSPACE` (`DUTY`, `HANDOVER`) + `staffDirectory` | Implemented & Verified |
| Study Activities & Notice Board | `/(roles)/hostel-community` → `HostelOperationsPart2("community")` | `HOSTEL_WORKSPACE` (`ACTIVITY`, `NOTICE`) | Implemented & Verified |
| Reports, Occupancy & Attendance CSV | `/(roles)/hostel-reports` → `HostelReportsAndAccount("reports")` | `buildHostelReportCsv` + real DB aggregations | Implemented & Verified |
| Notification Center & Mark Read | `/(roles)/hostel-notifications` → `HostelReportsAndAccount("notifications")` | `hostelNotifications` (`SchoolNotification` category `hostel`) | Implemented & Verified |
| `/portal/employee` Personal Workspace | `/(roles)/hostel-workspace` (`MyWorkspaceHubContent`) | `employeeSelfSummary` + `/(employee)/*` routes | Implemented & Verified |
| Profile, Preferences & Logout | `/(roles)/hostel-settings` → `HostelReportsAndAccount("settings")` | `performSecureLogout` + `usePreferencesStore` | Implemented & Verified |
| Student Hostel Tab & Mess/Attendance | `/portal/student/hostel` & `/(student)/campus` | `getStudentLibraryAndTransportOverview` (`hostel`) | Implemented & Verified |
| Receptionist Hostel Pass Sync | `/(receptionist)/pickup-releases` | `getMobileReceptionistDashboard` (`hostelGatePasses`) | Implemented & Verified |
