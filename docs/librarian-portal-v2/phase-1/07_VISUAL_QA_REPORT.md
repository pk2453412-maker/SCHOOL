# 07 — Visual QA Report (Playwright Chrome)

Captured against the dev-only preview route `apps/web/src/app/dev/librarian-portal/page.tsx` (gated by `apps/web/src/app/dev/layout.tsx` returning `notFound()` in production) on `http://localhost:3000/dev/librarian-portal`, using Playwright Chromium (`channel: "chrome"`, headless) with Playwright `page.route()` fulfilling realistic populated, empty, and 500 error responses for `/api/v1/school/library/overview`.

Note: Live authenticated backend screenshots against PostgreSQL were **BLOCKED** because dev DB (`127.0.0.1:55432`) had 0 schools and QA Compose DB (`127.0.0.1:55433`) was offline.

## Capture Matrix & Console / Overflow Metrics
| Screenshot | Viewport | Theme | Lang | Sidebar | State | Overflow-X | Console Errors |
|---|---|---|---|---|---|---|---|
| `desktop-1440-light.png` | `1440×900` | Light | EN | Expanded | Populated | No (`1440/1440`) | `0` |
| `desktop-1440-dark.png` | `1440×900` | Dark | EN | Expanded | Populated | No (`1440/1440`) | `0` |
| `desktop-1440-hindi.png` | `1440×900` | Light | HI | Expanded | Populated | No (`1440/1440`) | `0` |
| `desktop-1440-collapsed.png` | `1440×900` | Light | EN | Collapsed | Populated | No (`1440/1440`) | `0` |
| `desktop-1920-light.png` | `1920×1080` | Light | EN | Expanded | Populated | No (`1920/1920`) | `0` |
| `tablet-768-light.png` | `768×1024` | Light | EN | Drawer + bottom bar | Populated | No (`768/768`) | `0` |
| `mobile-390-light.png` | `390×844` | Light | EN | Drawer + bottom bar | Populated | No (`390/390`) | `0` |
| `mobile-320-light.png` | `320×568` | Light | EN | Drawer + bottom bar | Populated | No (`320/320`) | `0` |
| `desktop-1440-error.png` | `1440×900` | Light | EN | Expanded | 500 Error | No (`1440/1440`) | `0` |
| `desktop-1440-empty.png` | `1440×900` | Light | EN | Expanded | Empty | No (`1440/1440`) | `0` |

Screenshots are stored in `docs/librarian-portal-v2/phase-1/screenshots/`.

## Defect Found & Fixed During Visual QA
- **`PortalLocaleProvider.tsx` Strict Mode `localStorage` overwrite bug**: The initial screenshot run showed Hindi reverting to English because a mount `useEffect` wrote the default `"en"` back into `arclivo.portal.language` before the queued `Promise.resolve().then(() => setLanguage(saved))` read completed (under React Strict Mode double-mount). Fixed by removing the unconditional write `useEffect` and persisting strictly inside a memoized `setLanguage` callback. Re-verified with `desktop-1440-hindi.png` rendering `पुस्तकालय डेस्क`, `शुभ संध्या, Sunita`, Devanagari nav labels, and localized dates (`Due 3 जन॰`, `Due 18 दिस॰`).

## Visual Inspection Observations
- **Desktop Light & Dark (`1440px`, `1920px`)**: Warm `#f7f7f4` / deep charcoal `#101412` surfaces, crisp hairline borders, balanced 6-KPI row distinguishing `Book Titles` from `Physical Copies`, clean 7/5 `Recent Circulation` + `Today's Desk Activity` / `Needs Attention` split. Zero gradient banners, zero heavy shadows, zero fake covers.
- **Collapsed Rail**: `68px` rail centers the expand icon and keeps tooltips/icons aligned with ample content width.
- **Error State**: Zero fake `0` metrics — every KPI renders `Unavailable` with a `Retry` action, and each section shows a clear inline retry banner.
- **Empty State**: Shows real `0` values with `No circulation activity yet` and `All caught up` states.
- **Tablet & Mobile (`768px`, `390px`, `320px`)**: Zero horizontal overflow, accessible mobile drawer toggle, clean stacked `Employee Self-Service` CTA, 5-item bottom bar (`Desk`, `Catalog`, `Issue`, `Alerts`, `More`). (Note: Next.js dev indicator `N` appears only in dev mode; fixed bottom bar overlays mid-page solely in `fullPage: true` screenshot captures.)

## Minor Deferred Polish (Logged for Phase 2)
1. **Partial Hindi micro-copy**: `Today's Desk Activity` heading, KPI sub-captions (`Unique catalog titles`, `3118 available`, `27 due today`), circulation status pills (`Active`/`Returned`/`Lost`), and `Needs Attention` sentence descriptions still render in English during Hindi mode.
2. **Ultra-narrow `320px` text wrapping**: Loan metadata line (`Due 3 ...`) and `Today's Desk Activity` labels (`Issued To...`, `Returned ...`) truncate slightly at `320px` width.
