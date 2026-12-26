# 09. Accessibility Audit Report (WCAG 2.0 / 2.1 / 2.2 AA)

- **Status**: **PASS** (`0` automated violations across 15 audited representative pages via `axe-core`; full manual screen-reader certification not claimed solely from automated scans)
- **Tools**: In-browser `axe-core` running `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` rule tags in Chromium + Playwright keyboard & reduced-motion checks.

## Pages Audited (`0` Violations Reported Post-Fix)
`/`, `/products/school-erp`, `/features`, `/solutions/principals`, `/pricing`, `/pricing-calculator`, `/book-demo`, `/request-quote`, `/request-callback`, `/contact`, `/blog`, `/help`, `/resources`, `/faq`, `/partners`.

## Confirmed Accessibility Defects Fixed & Re-Verified
1. **ARIA `aria-required-children` (Critical)** on `/` (`Section04DayAtSchool.tsx`):
   - `Earlier Hour` / `Next Hour` `<button>` controls were nested inside `role="tablist"`. Moved them cleanly outside `role="tablist"` inside the column wrapper so only `role="tab"` elements live inside `role="tablist"`.
2. **WCAG AA Color Contrast (Serious)** on `/` & `/features`:
   - `Section11SchoolWebsites.tsx`: Template accent hex (`#d6ac38` = `2.13:1` on `#FFFFFF`) was used directly on 10px eyebrow text. Replaced text color with `#475467` (`> 7:1`) paired with an `aria-hidden="true"` accent swatch dot.
   - `FeatureDirectoryClient.tsx` & `WebsiteStudioPage.tsx`: `opacity-75` reduced secondary monospace category codes to `#737e8c` (`3.94:1` on `#F8FAFC`). Replaced with full-opacity `#475467` (`> 7:1`).
3. **WCAG 2.5.3 Label in Name (`label-content-name-mismatch`, Serious)** across all 15 routes (`MarketingHeader.tsx` & `dictionaries.ts`):
   - Fixed Logo link (`<ArclivoBrandMark />` + `<span className="sr-only"> — Home</span>` removing overriding `aria-label`), Language Toggle `languageToggleAria` (`हिन्दी — ...` / `English — ...`), and Search button `searchTriggerAria` (`Ctrl+K ...`).

## Keyboard & Motion Verification
- Skip link (`Skip to content` -> `#main-content`) present in `MarketingHeader.tsx`.
- Mega Menu (`Products`) opens cleanly, closes on `Escape`, and closes on outside pointer click.
- Mobile drawer traps focus and locks body scroll cleanly.
- Under `prefers-reduced-motion: reduce`, hero primary `<h1>` stays immediately readable (`opacity: 1`).
