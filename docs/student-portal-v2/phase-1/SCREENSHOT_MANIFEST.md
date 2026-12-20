# Screenshot Manifest — Student Portal 2.0 (Phase 1)

All screenshots captured with headless Google Chrome via Playwright against the real rendered `StudentPortalShell` and dashboard components at `http://localhost:3005/dev/student-portal` (`NODE_ENV !== "production"` preview harness with isolated Sunrise Public School / Aarav Sharma fixture because Docker PostgreSQL `55432`/`55433` was offline during this session).

| File | Description | Viewport | Theme / Locale |
| --- | --- | --- | --- |
| `screenshots/01-dashboard-desktop-light-1440.png` | Full **My School Day** dashboard, balanced 7/5 grid, single-row Quick Access | 1440×900 (fullPage) | Light / English |
| `screenshots/02-dashboard-desktop-dark-1440.png` | Full **My School Day** dashboard in dark theme | 1440×900 (fullPage) | Dark / English |
| `screenshots/03-dashboard-tablet-light-768.png` | Tablet layout with mobile menu trigger and bottom tab bar | 768×1024 | Light / English |
| `screenshots/04-dashboard-mobile-light-390.png` | Mobile layout with compact 2×2 metrics, Next Class, bottom nav | 390×844 | Light / English |
| `screenshots/05-profile-menu-desktop-light.png` | Open student profile dropdown (My Profile, Settings, Help, Language, Appearance, Sign out) | 1440×900 | Light / English |
| `screenshots/06-dashboard-hindi-desktop-light.png` | Live Hindi (`हिंदी`) interface across sidebar, header, greeting, schedule, homework | 1440×900 | Light / Hindi |
| `screenshots/07-sidebar-collapsed-desktop.png` | Collapsed icon-only desktop sidebar (post-overlap fix) | 1440×900 | Light / English |
| `screenshots/08-mobile-drawer-390.png` | Open mobile navigation drawer confirming zero admin links leaked | 390×844 | Light / English |

*Note: Before-state screenshots of the authenticated `/portal/dashboard` `"Student Portal Preview"` screen could not be captured because Docker Desktop / PostgreSQL (`55432`/`55433`) was not running. Exact code root causes were verified directly in `dashboard-presets.ts` and `erp-module-registry.ts`.*
