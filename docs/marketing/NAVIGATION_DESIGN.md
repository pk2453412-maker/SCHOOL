# Marketing Navigation Design

## Desktop Header & Mega Menu (`MarketingHeader.tsx` / `PlatformMegaMenu.tsx`)

- Transitions cleanly from an `8px` taller integrated warm ivory header (`74px`) at rest to a compact sticky bar (`60px`) after `24px` of vertical scroll.
- `Platform` opens a full-width editorial four-column mega menu (`01 Manage`, `02 Educate`, `03 Connect`, `04 Understand`) divided cleanly by hairline separators alongside a featured Campus Story panel.
- Zero hover-only traps: opened by explicit click/Enter/Space, dismissed cleanly via `Escape` (restoring focus to the `Platform` trigger button) or clicking/touching outside the header boundary.
- Primary actions stay concise: `Login` (`/login`) and `Book a Demo` (`/#book-demo`).

## Full-Screen Mobile Navigation (`MobileMarketingMenu.tsx`)

- Activated under `lg` breakpoints (`< 1024px`) via an accessible `44×44px` trigger button.
- Implements modal `role="dialog"`, `aria-modal="true"`, focus-trap `Tab` cycling, body scroll lock while open, accordion category toggles, `Escape` dismissal returning focus cleanly to the hamburger trigger, and thumb-friendly full-width `Book a Demo` and `Portal Login` actions.
