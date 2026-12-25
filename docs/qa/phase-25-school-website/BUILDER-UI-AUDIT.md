# Phase 25 — Website Builder & Mobile Surface UI Audit

**Platforms Audited:** `@arclivo/website-builder` Editor (`VisualBuilderWorkspace`, `Easy Mode` / `Advanced Mode`, Inspector, Drag & Drop, Responsive Device Switcher), Web Publishing & Preview (`WebsitePublishingPortalClient`, `WebsitePreviewPage`), and Android (`apps/mobile/app/(leadership)/website.tsx`, `principal/website-cms.tsx`).

---

## 1. Visual Website Builder UI (`packages/website-builder` & `apps/web`)
- **Responsive Editor & Inspector (`website-portal-v2.test.tsx`, `responsive-and-quality.test.tsx`, `renderer-and-a11y.test.tsx`):** Verified Easy vs Advanced editing modes, component search/insertion/reordering, undo/redo history, inline safe text sanitization, copy/paste style, theme token compilation, and desktop/tablet/mobile preview presets (`64/64` unit & UI assertions PASS).
- **Navigation Integrity (`website-portal-v2.test.ts`):** All 9 website modules organize cleanly into `Create`, `Manage`, `Grow`, and `Publish` sub-groups.
- **Draft Preview Banner (`preview/website/[token]/page.tsx`):** Displays high-contrast `"Preview Mode"` bar (`#0f172a` / `#f8fafc`), template identifier, and `"Unpublished draft preview · Not indexed"` label with `noindex, nofollow, noarchive` robots metadata.
- **Live Browser & PWA Runtime:** **BLOCKED** (Docker PostgreSQL unavailable on host).

## 2. Android App Surfaces (`apps/mobile`)
- **Website Overview (`/(leadership)/website.tsx`):** 3-tab `SegmentedControl` (`Overview`, `Pages`, `Media`), compact 2-column metric tiles (`Published pages`, `Setup progress`, `Media`, `SEO progress`), dual action buttons (`Mark preview reviewed` & `App Branding`), Web Studio handoff CTA, and setup checklist.
- **Principal Website & CMS (`/(leadership)/principal/website-cms.tsx`):** 3 pill tabs (`CMS`, `Analytics`, `Versions`), 30-day traffic bar chart, public event bottom sheet using school timezone date, and fixed release lifecycle buttons (`Approve` / `Publish` / `Rollback` only on eligible statuses).
- **Android Hardware / Emulator Safe-Area & Resume Runtime:** **BLOCKED** (`adb` / Android emulator unavailable on host).
