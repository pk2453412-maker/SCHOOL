# Phase 12 Mobile Screen & Component Inventory

## Navigation Shell & Primary Tabs
- Shell: `apps/mobile/src/features/hostel/HostelShell.tsx`
  - Branded Header: School Avatar/Title, Active Hostel/Branch/Academic Session/Date strip, Warden Display Name & Employee Code, Unread Notification Bell (`/(roles)/hostel-notifications`), EN/HI Switcher, Offline/Pending Draft indicator.
  - Permission-filtered 5-Tab Bottom Bar:
    1. `/(roles)/hostel` — **Home** (`HostelHomeScreen`)
    2. `/(roles)/hostel-rooms` — **Hostel** (`HostelRoomsHubScreen`)
    3. `/(roles)/hostel-attendance` — **Attendance** (`HostelAttendanceModuleScreen`)
    4. `/(roles)/hostel-requests` — **Requests** (`HostelRequestsModuleScreen`)
    5. `/(roles)/hostel-more` — **More** (`HostelOperationsPart1` hub)

## Dedicated Sub-Routes (`apps/mobile/app/(roles)/hostel-*.tsx`)
| Route File | Screen Component & Mode | Key Features |
|---|---|---|
| `hostel-buildings.tsx` | `HostelRoomsHubScreen("buildings")` | Building list, occupancy summary, add building, drill to floors |
| `hostel-floors.tsx` | `HostelRoomsHubScreen("floors")` | Floor occupancy, add floor, shortcut to floor night roll call |
| `hostel-room-detail.tsx` | `HostelRoomsHubScreen("room-detail")` | Room status, bed grid, add bed, maintenance/clearance confirmation |
| `hostel-allocate.tsx` | `HostelAdmissionsScreen("allocate")` | Eligible student search, building/floor/room/bed wizard, pending physical check-in |
| `hostel-transfers.tsx` | `HostelAdmissionsScreen("transfers")` | Bed/Room/Floor/Building transfers + Temporary transfer preservation |
| `hostel-students.tsx` | `HostelAdmissionsScreen("students")` | Searchable directory + 13-domain Student Profile sheet + Guardian `tel:` dialer |
| `hostel-student-profile.tsx` | `HostelAdmissionsScreen("profile")` | Deep link entry into student hostel profile |
| `hostel-night-rollcall.tsx` | `HostelAttendanceModuleScreen("night-rollcall")` | Room-by-room stepper, live roll call progress, pending filter |
| `hostel-qr-scan.tsx` | `HostelAttendanceModuleScreen("qr")` | `HostelScanner` (`expo-camera`) continuous/single scan + opaque manual fallback |
| `hostel-exceptions.tsx` | `HostelAttendanceModuleScreen("exceptions")` | Overdue outpass returns + unresolved attendance logging + guardian dialer |
| `hostel-visitors.tsx` | `HostelRequestsModuleScreen("visitors")` | Visitor registration, Expected/Checked-In/Overdue filters, `VISITOR:` QR token |
| `hostel-mess.tsx` | `HostelOperationsPart1("mess")` | Leave-deducted meal forecast, daily/weekly menu creation/publishing, served counts |
| `hostel-fees.tsx` | `HostelOperationsPart1("fees")` | Read-only hostel fee ledger & `FEE_QUERY` correction request |
| `hostel-inspections.tsx` | `HostelOperationsPart1("inspections")` | Room checklist inspections & follow-up completion |
| `hostel-housekeeping.tsx` | `HostelOperationsPart1("housekeeping")` | Area cleaning logs & verification |
| `hostel-maintenance.tsx` | `HostelOperationsPart1("maintenance")` | Maintenance status transitions + explicit room restoration clearance gate |
| `hostel-inventory.tsx` | `HostelOperationsPart1("inventory")` | Central inventory catalog & issue requests |
| `hostel-safety.tsx` | `HostelOperationsPart2("safety")` | Confidential complaints + independent escalation, Discipline, Restricted Welfare/Medical, Emergency Center |
| `hostel-staff.tsx` | `HostelOperationsPart2("staff")` | HR-linked staff availability, Duty assignment, Night Shift Handover |
| `hostel-community.tsx` | `HostelOperationsPart2("community")` | Study & Activities calendar + Scoped Hostel Notices |
| `hostel-reports.tsx` | `HostelReportsAndAccount("reports")` | Occupancy/Operations Charts & CSV Export (`Share.share` with formula injection neutralization) |
| `hostel-notifications.tsx` | `HostelReportsAndAccount("notifications")` | Hostel notification inbox, All/Unread filters, Mark read |
| `hostel-workspace.tsx` | `HostelReportsAndAccount("workspace")` | Employee attendance, leave balances & `MyWorkspaceHubContent` |
| `hostel-settings.tsx` | `HostelReportsAndAccount("settings")` | EN/HI switcher, Light/Dark theme, Camera permissions, Secure Logout |

## Reusable Hostel Foundation Modules
- `apps/mobile/src/features/hostel/hostel-api.ts` — Typed React Query hooks, permission capabilities, student/room/bed derived selectors, CSV helper
- `apps/mobile/src/features/hostel/hostel-locale.ts` — Complete EN & Devanagari HI dictionary (`useHostelStrings`)
- `apps/mobile/src/features/hostel/HostelBadges.tsx` — Semantic color + icon + text `BedStatusBadge`, `StudentPresenceBadge`, `HostelVisualBedGrid`
- `apps/mobile/src/features/hostel/HostelScanner.tsx` — Camera/QR state machine (`READY`, `SCANNING`, `STUDENT_FOUND`, `RECORDED`, `ALREADY_RECORDED`, `NOT_ASSIGNED`, `INVALID_QR`, `SESSION_CLOSED`, `CAMERA_DENIED`, `OFFLINE`)
- `apps/mobile/src/features/hostel/hostel-offline.ts` & `HostelOfflinePanel.tsx` — Encrypted SecureStore draft queue, conflict retention (`REQUIRES_REVIEW`), workspace/user epoch lock, sync history log
- `apps/mobile/src/features/hostel/HostelAttachments.tsx` — Private authenticated file upload & preview (`HOSTEL_ATTACHMENT`)
- `apps/mobile/src/features/hostel/ParentHostelConsent.tsx` — Parent guardian consent approval/rejection widget
