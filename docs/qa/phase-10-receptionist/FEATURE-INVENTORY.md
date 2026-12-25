# Phase 10 — Receptionist feature inventory

Audit date: 2026-12-25. Scope is the existing Receptionist / Front Office implementation in this repository. This inventory records discovered functionality; a route or component is not proof of live workflow completion.

## Repository footprint

| Surface | Discovered footprint | Evidence |
|---|---:|---|
| Dedicated web Front Office pages | 1 | `apps/web/src/app/(portal)/portal/front-office/page.tsx` |
| Related web admissions pages | 7 | `apps/web/src/app/(portal)/portal/admissions/**`, `analytics/admissions/page.tsx` |
| Android route screens | 9 | `apps/mobile/app/(receptionist)/*.tsx` |
| Dedicated Front Office API route files | 10 | `apps/web/src/app/api/v1/school/front-office/**/route.ts` |
| Front Office persistence models | 4 | `FrontOfficeVisitor`, `FrontOfficeAppointment`, `StudentPickupRelease`, `LostFoundItem` in `packages/database/prisma/schema.prisma` |
| Direct receptionist regression tests | 9 | `apps/mobile/tests/phase09-receptionist.test.tsx` |

Button/action totals are permission and state dependent and were not exhaustively counted; no total is claimed for them.

## Implemented and connected modules

| Module | Website | PWA | Android | Observed functions |
|---|---|---|---|---|
| Reception dashboard | Shared web portal shell/overview | Same web surface where installable | `index.tsx` | Counts/attention items from receptionist dashboard API; empty/error/loading states |
| Visitor management | Front Office page | Same web page | `visitors.tsx` | Register/check in, active list, history, checkout, duplicate active visit guard, pass QR scan/verify |
| Visitor pass | Opaque token shown after check-in | Same web surface | QR render and scanner | Pass token/QR verification and validity; no repository-backed PDF/print/export flow found |
| Appointments | Front Office page | Same web surface | `appointments.tsx` | Request, confirm, complete, cancel, no-show; host selection on Android; host overlap warning |
| Admission / contact enquiries | Admissions pages and CMS APIs | Same web surface | `enquiries.tsx` | Admission/contact enquiry lists and entry, status/follow-up notes, contact/call enquiry path |
| Follow-up | Admissions enquiry fields/status path | Same web surface | Enquiry follow-up fields and status | Notes/status fields exist; no separate callback scheduler/reminder module found |
| Employee/student directory | Shared search route, permission filtered | Same web surface | `directory.tsx` | Authorized school search, active host/employee lookup where returned |
| Student early pickup | Front Office page | Same web surface | `pickup-releases.tsx` | Guardian-initiated verified request, independent staff release or rejection |
| Lost and found | Front Office page | Same web surface | `lost-found.tsx` | Record found property, claim request, staff return/reject decision |
| Daily operations reports | Shared reports route | Same web surface | `reports.tsx` | Shared report workspace and permission-gated reporting |
| Shared employee functions | Shared employee routes | Same web surface | Links from `more.tsx` | Profile, attendance, leave and conditionally payslips |
| Calendar, tasks, notices, settings, logout | Shared portal routes | Same web surface | Links from `more.tsx` | Shared features; receptionist-specific runtime behavior not verified |

## Navigation and permissions

- Mobile tabs: Home, Visitors, Enquiries, Appointments, More. Four hidden routes are reachable from More or screen actions: pickup releases, lost-and-found, directory and reports.
- `RECEPTIONIST`, `FRONT_OFFICE_STAFF`, `Front Desk` aliases are mapped in `apps/mobile/src/features/workspace/role-registry.ts`.
- UI visibility uses existing permissions such as `visitors.view/create/update`, admission enquiry permissions and `school.search.use`. API services use tenant workspace authorization and branch checks.
- The web Front Office page now checks `visitors.view` before rendering the client component. API authorization remains the enforcement boundary for writes.

## Not found as receptionist-specific functionality

No receptionist-owned modules/routes were found for call center logs with duration/outcomes, callback reminders, late-entry attendance, student gate-pass approvals, staff gate passes, courier/postal/parcel tracking, document collection/handover, certificate or ID-card requests, complaints, reception notifications, or a receptionist-specific pass PDF/print flow. Related admissions, shared reports, notifications and employee self-service exist elsewhere but are not equivalent to these workflows.

PWA install/manifest/service-worker infrastructure exists in `apps/web`; it shares web routes. No separate Receptionist PWA implementation was discovered.

