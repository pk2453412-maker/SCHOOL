# 02 — Phase 1 Implementation Summary

## New Modules (`apps/web/src/features/librarian-portal/`)
| File | Responsibility |
|---|---|
| `librarian-portal.css` | Scoped `.library-theme` CSS custom properties (warm `#f7f7f4` light / `#101412` dark canvas, `#1f5c43` forest green / `#6ee7b7` dark accent, Devanagari-ready sans stack, `tabular-nums`, reduced-motion support). |
| `librarian-portal-config.ts` | `isLibrarianOnlyActor()`, `ALL_LIBRARIAN_NAV_GROUPS` (only real working routes), `isLibrarianNavItemActive()`, `resolveLibrarianPageTitle()`, `LIBRARIAN_HINDI_LABELS`, `getLibraryGreetingKey()`, `formatLibraryDate()`. |
| `LibrarianPrimitives.tsx` | `useLibraryT`, `LibraryPageHeader`, `LibraryMetric` (never renders fake `0` on API error), `LibraryStatusIndicator`, `LibrarySection`, `LibrarySkeleton`, `LibraryEmptyState`, `LibraryErrorState`. |
| `LibrarianSidebar.tsx` | 252px expanded desktop rail / 68px collapsed icon rail with centered expand control, school logo or `LibraryBig` mark, "Library Desk" branding, collapsible navigation groups, unread notification badge. |
| `LibrarianHeader.tsx` | Mobile drawer button, dynamic page title + branch/session context line, `Search Catalog` quick link, `ThemeToggle`, `NotificationCenter`, profile menu (`Employee Self-Service`, `My Profile`, `Settings`, `Account Security`, `Language`, `Sign out`). |
| `LibrarianPortalShell.tsx` | Accessible skip link, sticky header, desktop sidebar, mobile `Sheet` drawer (using `SheetTitle`), 5-item mobile bottom bar (`Desk`, `Catalog`, `Issue`, `Alerts`, `More`). |
| `LibrarianPortalRouteAdapter.tsx` | Bridges Server Component layout props with client `usePathname()` into `LibrarianPortalShell`. |
| `views/LibrarianDashboardView.tsx` | Real API-backed Library Desk dashboard consuming `/api/v1/school/library/overview`: greeting + branch/session, Employee Self-Service button, Quick Actions strip, 6-KPI strip (distinguishing `Book Titles` vs `Physical Copies`), `Recent Circulation` feed, `Today's Desk Activity`, and `Needs Attention` panel. |

## Modified Shared & Backend Files
- `apps/web/src/styles/globals.css` — imported `../features/librarian-portal/librarian-portal.css`.
- `apps/web/src/server/library/library.service.ts` — backward-compatibly expanded `getLibraryOverview()` (lines 227–350+) and converted concurrent `Promise.all` calls inside the Prisma interactive transaction into sequential awaits. Adds `titles`, `lostOrDamagedCopies`, `dueToday`, `issuedToday`, `returnedToday`, `waitingReservations`, `activeMembers`, and `recentLoans` (latest 8 transactions) while preserving all 6 original keys.
- `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` — updated `LIBRARIAN` preset to `"Arclivo Library Desk"` referencing `/portal/library` (removed `"planned"` text).
- `apps/web/src/app/(portal)/portal/page.tsx` — redirects `isLibrarianOnlyActor()` to `/portal/library`.
- `apps/web/src/app/(portal)/layout.tsx` — wraps `isLibrarianOnlyActor()` routes in `LibrarianPortalRouteAdapter`.
- `apps/web/src/app/(portal)/portal/library/page.tsx` — renders `<LibrarianDashboardView />` with school/staff/branch/session context from `resolveSchoolWorkspaceContext()`.
- `apps/web/src/app/(self-service)/layout.tsx` — passes `isLibrarianOnly` to `SelfServiceRouteShell` and skips unnecessary student/parent context DB lookups for librarian-only actors.
- `apps/web/src/features/self-service/SelfServiceRouteShell.tsx` — wraps `/portal/employee`, `/portal/account/*`, and `/portal/self-service` in `LibrarianPortalShell` for librarian-only users.

## Dev-Only Visual QA Harness
- `apps/web/src/app/dev/librarian-portal/page.tsx` — gated by `apps/web/src/app/dev/layout.tsx` (`notFound()` when `NODE_ENV === "production"`). Used strictly for Playwright visual verification of populated, dark, Hindi, collapsed, tablet, mobile, error, and empty states.

## Tests Added
- `apps/web/src/features/self-service/LibrarianPortalV2.test.ts` (4 unit tests covering actor detection, regression isolation against Student/Parent, dashboard preset, navigation hygiene, active route matching, page titles, timezone greetings, date formatting, and Hindi labels).
