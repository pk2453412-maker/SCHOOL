# Phase 18 — Security Guard Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 18 (Security Guard — Website + PWA + Android App)  
**Discovery Basis:** Inspection of `packages/permissions/src/registry/role-registry.ts`, `packages/database/prisma/schema.prisma`, `packages/operations/src/front-office/index.ts`, Web routes (`apps/web/src/app/(portal)/portal/front-office`, `portal/hostel/gate-passes`), API routes (`apps/web/src/app/api/v1/school/front-office/**`, `api/v1/school/hostel/gate-passes/**`, `api/v1/mobile/qr/verify`), and Android screens (`apps/mobile/app/(receptionist)/*`).

---

## 1. Role & Permission Discovery

Audit of all 28 role definitions in `packages/permissions/src/registry/role-registry.ts` confirms there is **no standalone `"SECURITY_GUARD"` role key** in the ERP. Physical gate security and front-desk gatekeeping workflows operate under:
- **`FRONT_OFFICE_STAFF`** and **`RECEPTIONIST`** (branch-scoped roles granted `visitors.view`, `visitors.create`, `visitors.update`, plus `visitors.export` / notifications / self-service for `FRONT_OFFICE_STAFF`).
- **Authorized Leadership & Hostel Wardens:** `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, `PRINCIPAL`, `VICE_PRINCIPAL`, and `HOSTEL_WARDEN` (for `hostel.manage_residents` gate-pass issuance/release).
- **Separation of Duties Enforced:**
  - `GUARDIAN` (`PARENT` / linked `visitors.request_pickup`) initiates early student pickup requests.
  - Gate/Front-office staff (`visitors.update`) cannot release students whose `guardianUserId === scope.actor.userId` (`SEPARATION_OF_DUTIES`).
  - Front-office / Security Guard cannot self-issue or override Hostel Warden gate-pass approvals.

---

## 2. Website & PWA Inventory (`apps/web`)

| Feature Area | Route / Component | Backend API | Status |
| :--- | :--- | :--- | :--- |
| Front Office & Security Gate Desk | `/portal/front-office` (`FrontOfficePortal.tsx`) | `GET /api/v1/school/front-office` | Present (`visitors.view`) — upgraded in Phase 18 |
| Visitor Pass Token Verification | `/portal/front-office` (`Verify visitor pass token`) | `POST /api/v1/school/front-office/visitors/verify` | **Added in Phase 18** (`verifyFrontOfficeVisitorPass`) |
| Visitor Register, Walk-ins & Checkout | `/portal/front-office` (`FrontOfficePortal.tsx`) | `POST /api/v1/school/front-office/visitors`, `PATCH .../checkout` | Upgraded in Phase 18 (search/filter, expired pass status, host names) |
| Visitor Appointments | `/portal/front-office` | `POST/PATCH /api/v1/school/front-office/appointments/*` | Present (`REQUESTED -> CONFIRMED -> COMPLETED / CANCELLED / NO_SHOW`) |
| Student Pickup Release Desk | `/portal/front-office` | `POST .../pickup-releases/[id]/release`, `PATCH .../decision` | **Security Fix in Phase 18** (live guardian authorization re-check, readable names) |
| Hostel Gate Pass Summary (Read-Only Gate View) | `/portal/front-office` | `GET /api/v1/school/front-office` | **Added in Phase 18** (approved/released pass reference) |
| Hostel Gate Passes (Full Release/Return) | `/portal/hostel/gate-passes` (`HostelPortalSections.tsx`) | `/api/v1/school/hostel/gate-passes/**` | Present (`hostel.manage_residents` Warden boundary) |
| Lost & Found Register & Claim Review | `/portal/front-office` | `/api/v1/school/front-office/lost-found/**` | Present (dual-control claim return) |
| Vehicle, Staff Gate, Courier & Patrol Incident Logs | — | — | **Not Present in Backend/UI** (`NOT APPLICABLE`) |

---

## 3. Android App Inventory (`apps/mobile/app/(receptionist)/`)

| Screen / Module | Navigation Tab | API / Service | Phase 18 Notes |
| :--- | :--- | :--- | :--- |
| Reception / Security Home | Tab 1 (`Home` -> `index.tsx`) | `GET /api/v1/mobile/dashboards/receptionist` | Active visitors, expired pass alerts, pending pickups, quick actions |
| Visitors & QR Pass Scanner | Tab 2 (`Visitors` -> `visitors.tsx` + `VisitorQrScanner.tsx`) | `POST /api/v1/mobile/qr/verify`, `visitors` | **Fixed in Phase 18:** Supports `GATEPASS:` + `VISITOR:`, distinguishes Not Found / Checked Out / Expired / Revoked |
| Enquiries & Call Logs | Tab 3 (`Enquiries` -> `enquiries.tsx`) | `cms/*-enquiries`, inbox | Present (for `RECEPTIONIST` / enquiry grants) |
| Scheduled Appointments | Tab 4 (`Appointments` -> `appointments.tsx`) | `/api/v1/school/front-office/appointments` | 30-min host conflict check, status transitions |
| More Menu & Self-Service | Tab 5 (`More` -> `more.tsx`) | Shared Employee Workspace | Employee profile/attendance/leave kept separate; navigates to Pickup Releases, Lost & Found, Directory, Daily Reports |
| Student Early Departure & Hostel Gate Passes | Hidden Route (`pickup-releases.tsx`) | `/pickup-releases/[id]/release` | **Upgraded in Phase 18:** Flags expired approved Hostel Gate Passes & opens read-only Verification Sheet |
| Lost & Found | Hidden Route (`lost-found.tsx`) | `/lost-found/**` | Claim & dual-control return |
| Daily Operations Summary | Hidden Route (`reports.tsx`) | `dashboards/receptionist` | Explicitly flags Courier/Postal registers as `UNAVAILABLE` |
