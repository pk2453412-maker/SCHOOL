# Website Component Accessibility Standard (WCAG 2.2 AA)

Public school websites rendered by `@arclivo/website-builder` enforce consistent WCAG 2.2 AA baselines across all 132 components and 20 templates:

## Mandatory Controls & Landmarks

- **Landmarks & Heading Hierarchy**: Single-level `<h1>` reserved for primary hero sections; subsequent sections use structured `<h2>` and `<h3>` elements cleanly; headers emit `<header>` + `<nav>` and footers emit `<footer>`.
- **Keyboard Operability**:
  - Header menus, mega-menus, and mobile drawers support keyboard focus, `Escape` dismissal, and `aria-expanded` / `aria-controls` states.
  - `AccessibleCarousel`, announcement tickers (`announcements.ticker`), and lightboxes (`gallery.accessible-lightbox`, `gallery.category-filtered`) expose accessible `aria-label` buttons, pause/resume toggles for auto-rotating content, and `ArrowLeft` / `ArrowRight` / `Escape` navigation.
  - FAQ accordions (`faq`, `admissions.faq`) use semantic `<button aria-expanded>` and `role="region"` disclosures.
- **Reduced Motion**:
  - `MotionReveal` (`src/components/common/MotionReveal.tsx`) checks `@media (prefers-reduced-motion: reduce)` / CSS reduced-motion utility handling and ensures core text remains immediately visible without blocking initial paint.
- **Color Contrast & Alternative Text**:
  - Contrast utilities (`src/utils/contrast.ts`) audit theme foreground/background ratios; `ResponsiveImage` preserves aspect ratios and requires safe `alt` strings or accessible fallback frames.
- **Automated Audit Scope**:
  - Verified in Vitest (`tests/renderer-and-a11y.test.tsx` and `tests/phase13-library-and-templates.test.tsx`). Full Playwright + axe-core visual audit at `360px`–`1920px` remains pending live browser runtime setup (`pnpm install` + Playwright Chromium).
