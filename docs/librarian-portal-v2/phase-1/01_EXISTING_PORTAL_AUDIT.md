# 01 — Existing Librarian Portal Audit

## Scope
Repository: `Arclivo School Cloud` (`apps/web`, `packages/library`, `apps/web/src/server/library`).
Phase: **Librarian Portal Improvement — Phase 1 of 4 (`Arclivo Library Desk`)**.

## Existing Pages Found
All 7 existing pages live under `apps/web/src/app/(portal)/portal/library/` and render `LibraryPortalView` from `apps/web/src/features/library/LibraryPortalSections.tsx`:

| Route | File | Previous Behavior |
|---|---|---|
| `/portal/library` | `page.tsx` | Generic admin-styled overview card grid inside `SchoolPortalLayout` |
| `/portal/library/catalog` | `catalog/page.tsx` | Book catalog table + add title/edition form |
| `/portal/library/copies` | `copies/page.tsx` | Physical copy register + add copy form + browser text print |
| `/portal/library/members` | `members/page.tsx` | Library members table + register member form (by student/employee ID) |
| `/portal/library/issue` | `issue/page.tsx` | Issue book form, return-by-barcode with USB/camera scanner, recent loans table |
| `/portal/library/reservations` | `reservations/page.tsx` | Reservation queue + cancel + reserve edition form |
| `/portal/library/policies` | `policies/page.tsx` | Borrowing policy form (max loans, loan days, renewals, grace, hold hours, fine quote rate) |

## Existing Backend API Routes Found
14 real PostgreSQL-backed API routes under `apps/web/src/app/api/v1/school/library/`:
- `overview`
- `libraries`
- `books`
- `categories`
- `copies`
- `members`
- `policies`
- `loans`
- `loans/issue`
- `loans/return-by-barcode`
- `loans/[loanId]/return`
- `loans/[loanId]/renew`
- `reservations`
- `reservations/[reservationId]/cancel`

## Root Causes Identified
1. **Generic preset label**: `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` defined the `LIBRARIAN` preset as `"School calendar and planned library circulation widget."`.
2. **Missing redirect**: `apps/web/src/app/(portal)/portal/page.tsx` redirected `STUDENT`-only and `PARENT`-only actors, but did not redirect `LIBRARIAN`-only staff to `/portal/library`.
3. **Admin shell leakage**: `apps/web/src/app/(portal)/layout.tsx` rendered the full `SchoolPortalLayout` for librarian-only users, exposing irrelevant school administration navigation and workspace clutter.
4. **Thin overview service + concurrent transaction queries**: `getLibraryOverview()` in `apps/web/src/server/library/library.service.ts` returned only 6 counts (`libraries`, `copies`, `availableCopies`, `activeLoans`, `overdueLoans`, `readyReservations`) and used `Promise.all` inside `withTenantTransaction`.
5. **Disconnected self-service navigation**: `apps/web/src/app/(self-service)/layout.tsx` did not wrap `/portal/employee`, `/portal/account/*`, or `/portal/self-service` in the Librarian shell for librarian-only actors, and previously ran unnecessary student/parent context lookups.

## Constraints Respected
- Reused existing Next.js 16.5.1, React 19, Tailwind CSS v4, Prisma, PostgreSQL, auth, RBAC, and `@arclivo/ui` primitives.
- Preserved `LibraryPortalSections.tsx` backward compatibility for School Admin and multi-role staff.
- Did not alter Student Portal 2.0, Parent Portal 2.0, Teacher, School Admin, Principal, HR, Finance, Billing, Sales, Marketing, or Website Builder portals.
