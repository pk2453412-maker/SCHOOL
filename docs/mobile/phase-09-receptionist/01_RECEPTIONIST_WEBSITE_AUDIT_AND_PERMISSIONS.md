# 01 — Receptionist Website Audit & Permission Matrix (Phase 09)

## Actual Role Identifiers & Scope
Audited directly from `packages/permissions/src/registry/role-registry.ts:2061-2084` & `:2235-2247`, `apps/web/src/features/operations/FrontOfficePortal.tsx`, and `apps/web/src/app/(portal)/portal/admissions/page.tsx`:
- **Primary Role Key:** `RECEPTIONIST` (`Receptionist`, `workspaceFamily: "ADMIN"`, scope: `BRANCH`)
- **Related Variant Role Key:** `FRONT_OFFICE_STAFF` (`Front Office Staff`, normalized to `RECEPTIONIST` workspace inside `apps/mobile`, `workspaceFamily: "EMPLOYEE"`, branch scope for `visitors.{view,create,update,export}` + self-service leave/attendance)
- **Workspace location:** Dedicated `/(receptionist)` 5-tab workspace inside existing shared school-branded app (`apps/mobile`). **No separate Receptionist APK.**

## Exact Server Permissions Comparison (`RECEPTIONIST`)
| Capability / Domain | Granted to `RECEPTIONIST` | Denied / Restricted |
| --- | --- | --- |
| Workspace / Desk Base | `school.dashboard.view`, `school.workspace.switch_branch`, `school.calendar.view`, `school.tasks.view`, `school.search.use`, `school.notifications.view`, `school.notifications.manage_preferences`, `school.view` | Platform admin, branch structure mutation |
| Front Office Visitors & Desk | `visitors.view`, `visitors.create`, `visitors.update` | Financial ledgers, payroll, HR files, student marks |
| Early Student Pickup Release | Uses `visitors.view` + `visitors.update` + **independent separation-of-duties check** (`guardianUserId !== releasingStaffUserId` + active verified `StudentGuardianRelationship.isAuthorizedPickup`) | Guardian consent creation (`visitors.request_pickup` is parent/guardian only) |
| Admissions Pipeline | `admissions.view`, `admissions.create`, `school.admission_enquiries.view`, `school.admission_enquiries.manage`, `school.contact_enquiries.view`, `school.contact_enquiries.manage` | `school.admission_applications.view` (belongs to `ADMISSION_MANAGER` / Admin), `admissions.approve`, `admissions.review`, `admissions.verify_documents`, `admissions.convert` |
| Communication Inbox | `school.communication.view`, `school.communication.inbox.view`, `school.communication.inbox.reply`, `school.communication.inbox.assign`, `school.communication.send` | External WhatsApp/SMS without opt-in consent |
| Reports & Exports | None (`reports.view`, `school.reports.view`, and `visitors.export` omitted on `RECEPTIONIST`) | `/api/v1/school/reports` (would 403 -> avoided via Reception Daily Summary view) |

## Real Backend API Routes Connected
- **Dashboard & Enriched Desk State:** `GET /api/v1/mobile/dashboards/receptionist` (`mobile-dashboards.service.ts:1853`) — loads active `hosts` (names/depts only, no salary), enriched `visitors`, `appointments`, enriched `pickupReleases` (including live `authorizationValid` + `canReleaseByCurrentUser`), `lostFound`, enquiry counts, inbox open count, and front-desk tasks.
- **Visitors & Checkout:** `POST /api/v1/school/front-office/visitors` (`idempotencyKey`, generates opaque `passToken` UUID + 12h expiry), `PATCH /api/v1/school/front-office/visitors/[visitorId]/checkout`.
- **QR Pass Verification:** `POST /api/v1/mobile/qr/verify` (`expectedKind: "VISITOR_PASS"`, checks `CHECKED_IN && passExpiresAt > now` server-side).
- **Appointments:** `POST /api/v1/school/front-office/appointments`, `PATCH /api/v1/school/front-office/appointments/[appointmentId]` (`CONFIRMED` | `COMPLETED` | `CANCELLED` | `NO_SHOW`).
- **Student Early Departure / Pickup:** `POST /api/v1/school/front-office/pickup-releases/[pickupId]/release` (`identityVerified: true` + `idempotencyKey` + separation-of-duties), `PATCH /api/v1/school/front-office/pickup-releases/[pickupId]/decision` (`REJECT` + `reason`).
- **Lost & Found:** `POST /api/v1/school/front-office/lost-found`, `POST .../claim`, `PATCH .../decision` (`RETURN` | `REJECT` + separation-of-duties).
- **Admission & Contact Enquiries:** `GET/POST/PATCH /api/v1/school/cms/admission-enquiries` (internal `POST` added with `409 DUPLICATE_ENQUIRY` prevention) and `/api/v1/school/cms/contact-enquiries` (`POST` added for walk-in/call logging).
- **Communication Inbox:** `GET /api/v1/school/communication/inbox`, `POST /api/v1/school/communication/inbox/[id]`.
- **Authorized ERP Search:** `GET /api/v1/school/search` (`school.search.use`).

## Backend-Absent Modules (`NOT_IN_EXISTING_BACKEND`, Not Fabricated)
Verified across `packages/database/prisma/schema.prisma` and `apps/web/src/app/api/v1/school/`:
1. **Courier / Incoming Postal / Outgoing Dispatch Registers:** No database models or `/api/v1/school/*courier*` or `postal` endpoints exist.
2. **Dedicated Telephone Call Register Table (`CallLog`):** `contact_enquiries` serves general & phone inquiry logs; separate call-recording/telecom logs do not exist.
3. **Visitor Binary Photo Capture Storage & Standalone Thermal Gate-Pass Print Driver:** `FrontOfficeVisitor` schema stores text fields and opaque `passToken` without a `photoAssetId` column, and `expo-print` is not installed (QR share uses `Share` with opaque token only).
4. **School-wide Admission Document Verification & Application Conversion:** Strictly reserved for `ADMISSION_MANAGER` / `SCHOOL_ADMIN` (`admissions.verify_documents`, `admissions.convert`), and document uploads belong to public intake (`/api/v1/public/forms/...`).
