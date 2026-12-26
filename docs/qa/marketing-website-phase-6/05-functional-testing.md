# 05. Functional, Navigation & Interactive Verification

- **Status**: **PASS**

## Summary of Executed Checks
1. **Desktop Header & Mega Menu (`MarketingHeader.tsx`)**:
   - Clicking `Products` expands `#products-dropdown`; `Escape` key closes panel and returns focus cleanly.
   - `Control+k` opens the Global Public Search modal (`role="dialog"`); `Escape` closes it cleanly.
   - Active top-level highlighting fixed for `/blog`, `/partners`, `/careers`, `/customer-support`, `/trust-center`, `/tutorials`, `/implementation`, and `/updates`.
   - Note: Colliding `(marketing)/support/page.tsx` route was moved cleanly to `/customer-support` (preserving authenticated `(portal)/support` intact).
2. **Mobile Drawer (`MobileMarketingMenu.tsx`)**:
   - Verified drawer opens, locks body scroll, and unlocks scroll cleanly on close.
3. **Interactive Widgets (Vitest + Chromium)**:
   - Homepage `Section03ProductPreview`, `Section04DayAtSchool`, `Section05SchoolErpOverview`, `Section08SchoolTransport`, `Section09RoleSolutions`, `Section10MobileExperience`, `Section11SchoolWebsites`, and `Section16Faq` verified interactively via `marketing-homepage.test.tsx`.
   - School Studio (`improvement-phase2-ui.test.tsx`): verified identity edits, palette switches, device viewport buttons, mobile screen previews, and reset state.
   - Pricing Calculator (`/pricing-calculator`): verified student parameter updates dynamically propagate into `Carry Requirements to Request Quote` URL query parameters (`students=1250`).
   - Contact Routing (`/contact`): verified clicking `Existing Customer Support` reveals `Sign In to Support Portal` (`/login`) and hides the public enquiry form.
4. **Reduced Motion**:
   - Under `prefers-reduced-motion: reduce`, homepage primary `<h1>` rendered immediately visible (`opacity: "1"`).
5. **Broken Anchors / Dead Links**:
   - Scanned 243 rendered pages and 317 source files: **0** `href="#"` placeholders, **0** empty anchor hrefs, **0** failed internal links (`404` on `/blog/definitely-does-not-exist-phase6` intentionally renders `MarketingNotFound`).
