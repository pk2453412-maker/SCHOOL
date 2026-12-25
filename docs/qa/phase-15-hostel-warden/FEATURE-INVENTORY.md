# Phase 15 — Hostel Warden Feature Inventory (Website + PWA + Android)

**Project:** Arclivo School Cloud ERP  
**Role Under Audit:** `HOSTEL_WARDEN` (scope `"SCHOOL"`, 29 permission grants in `packages/permissions/src/registry/role-registry.ts`)  
**Platforms Audited:** Website (`apps/web`), PWA (`apps/web/public/sw.js` + `apps/web/src/app/manifest.webmanifest/route.ts`), Android (`apps/mobile`)

---

## 1. Permissions Discovered (`HOSTEL_WARDEN`)

Source: `packages/permissions/src/registry/role-registry.ts`

- School / Core: `school.dashboard.view`, `school.workspace.switch_branch`, `school.calendar.view`, `school.tasks.view`, `school.search.use`, `school.notifications.view`, `school.notifications.manage_preferences`, `school.communication.preferences.manage`, `school.view`
- Employee Self-Service: `attendance.view` (own), `leave.view` (own), `leave.apply` (own), `leave.cancel` (own)
- Visitor Desk Shared Access: `visitors.view`, `visitors.create`, `visitors.update`
- Hostel Operations:
  - `hostel.view`
  - `hostel.manage_rooms`
  - `hostel.assign_beds`
  - `hostel.manage_residents`
  - `hostel.mark_attendance`
  - `hostel.export`
  - `hostel.manage_mess`
  - `hostel.manage_operations`
  - `hostel.manage_inventory`
  - `hostel.manage_complaints`
  - `hostel.manage_sensitive`
  - `hostel.communicate`
  - `hostel.view_fees`

---

## 2. Website & PWA Routes Discovered

| Route | Component / Handler | Primary Capabilities |
| :--- | :--- | :--- |
| `/portal/hostel` | `HostelWardenWorkspace` | 5-tab Warden Desk (`home`, `hostel`, `attendance`, `requests`, `more`), bilingual EN/HI toggle, hostel selector, KPI tiles, alert deep-links, room/bed inventory, attendance batch save/lock, leave/pass/visitor/record queues |
| `/portal/hostel/hostels` | `HostelPortalView` (`section="hostels"`) | Hostel registry cards, create hostel form, gender policy & capacity summary |
| `/portal/hostel/rooms` | `HostelPortalView` (`section="rooms"`) | Building/floor/room list, create room & initial beds, live bed status list |
| `/portal/hostel/residents` | `HostelPortalView` (`section="residents"`) | Resident allocations, allocate bed to student, complete allocation |
| `/portal/hostel/attendance` | `HostelPortalView` (`section="attendance"`) | Daily hostel attendance marking |
| `/portal/hostel/leave` | `HostelPortalView` (`section="leave"`) | Guardian-consented leave requests, warden approve/reject |
| `/portal/hostel/gate-passes` | `HostelPortalView` (`section="gatepasses"`) | Authorized outpasses, pickup release & physical return tracking |
| `/manifest.webmanifest` + `/sw.js` | PWA Shell | Installable web manifest (`start_url: /portal/`, `display: standalone`), push notifications, static asset cache (`arclivo-static-v29`), offline fallback (`/offline.html`) |

---

## 3. Android App Routes Discovered

Source: `apps/mobile/app/(roles)/hostel*.tsx` backed by `apps/mobile/src/features/hostel/`

- **Primary 5-Tab Navigation:**
  1. `/(roles)/hostel` — `HostelHomeScreen` (KPIs, Today Overview, Quick Actions, Alerts, EN/HI toggle)
  2. `/(roles)/hostel-rooms` — `HostelRoomsHubScreen` (Buildings, Floors, Rooms, Visual Bed Grid)
  3. `/(roles)/hostel-attendance` — `HostelAttendanceModuleScreen` (Morning/Afternoon/Evening/Night/Study/Special attendance)
  4. `/(roles)/hostel-requests` — `HostelRequestsModuleScreen` (Leave, Consent, Outpasses, Visitors)
  5. `/(roles)/hostel-more` — Hub grid to specialized sub-modules
- **Specialized Sub-Routes (20 routes):**
  - `hostel-buildings`, `hostel-floors`, `hostel-room-detail`
  - `hostel-allocate`, `hostel-transfers`, `hostel-students`, `hostel-student-profile`
  - `hostel-night-rollcall`, `hostel-qr-scan`, `hostel-exceptions`
  - `hostel-visitors`
  - `hostel-mess`, `hostel-fees`, `hostel-maintenance`, `hostel-inventory`
  - `hostel-safety`, `hostel-staff`, `hostel-reports`, `hostel-notifications`, `hostel-workspace`, `hostel-settings`

---

## 4. Backend APIs & Services Discovered

- `apps/web/src/server/operations/hostel-access.ts` — Branch, hostel, building, floor isolation & permission enforcement (`hostelAccess`, `assertHostelAccess`)
- `apps/web/src/server/operations/hostel.service.ts` — Core CRUD & transactions (`createHostel`, `createHostelRoom`, `allocateHostelBed`, `markHostelAttendance`, guardian leave, decision, gate pass issue/release/return)
- `apps/web/src/server/operations/hostel-workspace.service.ts` — Workspace aggregation, observations, facility management (`building`, `floor`, `add-bed`, `bed-status`, `room-update`), resident lifecycle (`check-in`, `checkout`, `transfer`, `transfer-return`), student QR card lookup, record workflows
- `apps/web/src/server/operations/hostel-consent.service.ts`, `hostel-integrations.service.ts`, `hostel-files.service.ts`, `hostel-notifications.ts`
- **API Endpoints under `/api/v1/school/hostel/`:** `hostels`, `rooms`, `allocations`, `allocations/[allocationId]/complete`, `attendance`, `leave-requests`, `leave-requests/[requestId]/decision`, `gate-passes`, `gate-passes/[passId]/release`, `gate-passes/[passId]/return`, `workspace`, `workspace/attendance`, `workspace/assignments`, `workspace/add-bed`, `workspace/bed-status`, `workspace/building`, `workspace/building-update`, `workspace/floor`, `workspace/floor-update`, `workspace/room-update`, `workspace/check-in`, `workspace/checkout`, `workspace/transfer`, `workspace/transfer-return`, `workspace/consent-request`, `workspace/files`, `workspace/integrations`, `workspace/leave-revise`, `workspace/student-card`
