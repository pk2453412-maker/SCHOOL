# Phase 15 — Website, PWA, and Android UI Audit

## 1. Website UI (`apps/web`) Audit

- **Responsive Breakpoints:**
  - `HostelWardenWorkspace.tsx` uses responsive utility classes (`mx-auto max-w-5xl space-y-5 px-4 pt-6 pb-28`, `grid-cols-2 gap-3 sm:grid-cols-3`, sticky bottom mobile tab bar / accessible buttons with `min-h-11` = `44px` touch targets).
  - `HostelPortalSections.tsx` uses `@arclivo/ui` `DataTable` inside standard portal cards.
- **Improvements Applied:**
  - Replaced raw user UUIDs in staff dropdowns with human-readable `displayName` values from `staffDirectory`.
  - Fixed bed status border styling so `INACTIVE` / `OUT_OF_SERVICE` displays muted slate border vs red border for `MAINTENANCE` / `UNDER_MAINTENANCE`.
  - Fixed bilingual EN/HI toggle labels and dashboard alert deep-links (`EMERGENCY_ACTIVE`, `OVERDUE_RETURN`, `ATTENDANCE_EXCEPTION`, `UNVERIFIED_VISITOR`, `URGENT_MAINTENANCE`, `PENDING_WELFARE`, `CRITICAL_COMPLAINT`).
  - Added resilient loading in `HostelPortalView` so view-only hostel staff do not encounter error banners caused by unrelated 403 responses on `leave-requests` / `gate-passes`.

## 2. PWA UI (`apps/web/public/sw.js` & `manifest.webmanifest`) Audit

- **Manifest:** `start_url: "/portal/"`, `scope: "/portal/"`, `display: "standalone"`, SVG app icon (`/arclivo.svg`), theme color `#0f172a`.
- **Service Worker:** Explicitly avoids caching private portal HTML documents or `/api/v1/*` payloads; caches static assets only (`arclivo-static-v29`), serves `/offline.html` on offline navigation failure, and handles push notification click routing to `url`.
- **Limitation:** Live browser PWA installability & Web Push delivery tests could not run because Playwright browser execution against an isolated live PostgreSQL instance is blocked on this host (no live DB / Docker engine running).

## 3. Android UI (`apps/mobile/src/features/hostel/`) Audit

- **Navigation Structure:** Clean 5-tab bar (`Home`, `Hostel`, `Attendance`, `Requests`, `More`) with EN/HI switcher, theme support (`light`/`dark`), safe area wrappers (`AppScreen`/`HostelShell`), skeleton loading, pull-to-refresh, and search/filter chips.
- **Touch Targets & Forms:** Uses `@/design-system` `44px+` controls (`FilterChip`, `AppButton`, `SelectInput`, `BottomSheet`, `ConfirmationDialog`).
- **Fixes Applied:**
  - Bed status badges (`BedStatusBadge`) and visual grid (`BedVisualGrid`) now render **UNDER_MAINTENANCE** (Red + wrench icon + bilingual label) and **OUT_OF_SERVICE** (Grey + bilingual label) alongside `AVAILABLE` (Green), `OCCUPIED` (Blue), `RESERVED` (Orange), and `INACTIVE` (Grey).
  - Allocation room selector strictly filters `r.status === "ACTIVE"` rooms that contain at least one `AVAILABLE` bed, preventing selection of rooms under maintenance.
  - Permanent checkout opens an interactive 4-step clearance checklist BottomSheet (`bedConditionOk`, `keysReturned`, `itemsReturned`, `messCleared`) before submission.
  - Student QR lookup cleanly displays `studentName ?? displayName` from backend response.
- **Runtime Constraint:** Rendered and verified in JSDOM via `@testing-library/dom` + React 19; physical Android emulator runtime could not be launched because `adb` and an Android AVD are unavailable in this Windows QA environment.
