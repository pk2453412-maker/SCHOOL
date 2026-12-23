# Phase 12 API & Database Audit

## 1. Existing Prisma Schema & Migration Coverage
All Phase 12 operational entities reside in `packages/database/prisma/schema.prisma` and are protected by PostgreSQL Row-Level Security (`school_id`, `branch_id`) and composite tenant foreign keys enforced in `packages/database/prisma/migrations/20270503000100_hostel_warden_workspace/migration.sql`:

- Core Models: `Hostel`, `HostelBuilding`, `HostelFloor`, `HostelRoom`, `HostelBed`, `HostelAllocation`, `HostelAttendance`, `HostelLeaveRequest`, `HostelGatePass`
- Workspace Models: `HostelStaffAssignment`, `HostelWorkspaceRecord`, `HostelWorkspaceEvent`, `HostelSessionObservation`
- Cross-Module Linked Models: `Student`, `StudentEnrollment`, `StudentGuardian`, `StudentGuardianRelationship`, `StudentDocument`, `Employee`, `EmployeeDailyAttendance`, `LeaveBalance`, `SchoolNotification`, `SchoolProfile`, `AcademicSession`, `StudentFeeInvoice`, `InventoryItem`, `InventoryIssueRequest`, `MobileSyncOperation`

No destructive migrations were added in Phase 12; existing additive columns (`HostelWorkspaceRecord.payload` JSONB, `HostelRoom.roomType`, `HostelRoom.facilities`) support all new structured domain attributes cleanly.

## 2. Backend APIs Integrated & Enriched
| Endpoint | Handler / Service | Enhancement / Contract |
|---|---|---|
| `GET/POST/PATCH /api/v1/school/hostel/workspace` | `hostel-workspace.service.ts` | Enriched with `wardenProfile`, `staffDirectory`, `studentDetails`, `todaySummary`, `importantAlerts`, `messSummary`, `attendanceHistory`, `hostelNotifications`, `employeeSelfSummary`; added in-app notices on `NOTICE`/`WELFARE` |
| `POST /api/v1/school/hostel/workspace/facilities` | `manageHostelFacility` | Added `roomType`, `facilities`, `approvedOccupancy` bounds checks (`room-update`) and `sortOrder` (`floor-update`) |
| `POST /api/v1/school/hostel/workspace/resident` | `hostelResidentAction` | Supports `CHECK_IN`, `TRANSFER` (permanent & temporary), `CHECKOUT` clearance gate |
| `POST /api/v1/school/hostel/workspace/attendance` | `saveHostelSession` | Optimistic version conflict detection (`VERSION_CONFLICT`), lock enforcement (`ATTENDANCE_LOCKED`), verified leave/outpass checks |
| `POST /api/v1/school/hostel/workspace/student-card` | `resolveHostelStudentCard` | Opaque QR card resolution returning `allocationId`, `studentId`, `studentName`, `admissionNumber`, `roomNumber`, `bedCode` |
| `POST /api/v1/school/hostel/workspace/leave-revise` *(New)* | `reviseHostelLeaveRequest` | Clears stale `guardianAuthorizedAt = null` whenever departure, return, or destination materially changes |
| `GET /api/v1/school/hostel/workspace/integrations` | `hostel-integrations.service.ts` | Read-only fee invoices + central inventory items/requests |
| `GET/POST /api/v1/school/hostel/workspace/files` | `hostel-files.service.ts` | Private `HOSTEL_ATTACHMENT` upload/download/preview scoped by tenant & hostel permission |
| `GET/POST /api/v1/school/hostel/leave-requests` | `hostel.service.ts` | Enriched with guardian in-app notices on approval |
| `GET/POST /api/v1/school/hostel/gate-passes` | `hostel.service.ts` | Guardian pickup verification, `RELEASE`, `RETURN`, and guardian departure/return notifications |
| `GET/POST /api/v1/school/self-service/parent/hostel/consent` | `hostel-consent.service.ts` | Enriched with student `attendanceSummary` (14 sessions) & consent audit |
| `POST /api/v1/mobile/sync` | `mobile-core.service.ts` | Added `HOSTEL_ATTENDANCE_DRAFT` & `HOSTEL_RECORD_DRAFT` offline batch synchronization with conflict preservation |
| `GET /api/v1/mobile/student/campus` | `mobile-dashboards.service.ts` | Synchronizes hostel attendance summary, published mess menu, and hostel notices to Student app & web portal |
| `GET /api/v1/school/self-service/parent/transport-hostel` | `parent-portal.service.ts` | Synchronizes hostel attendance summary, published mess menu, and hostel notices to Parent app & web portal |
| `GET /api/v1/mobile/dashboard?role=receptionist` | `mobile-dashboards.service.ts` | Synchronizes `hostelGatePasses` summary to Receptionist gate view without exposing resident room/bed numbers |
