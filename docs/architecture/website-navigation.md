# Website Navigation Engine

## Data Model & Menus

`WebsiteNavigation` (`website_navigation`) stores per-school menus keyed by `(schoolId, menuKey)` supporting `"main"`, `"secondary"`, and `"footer"` menus.

Each navigation item validates against `websiteNavigationSchema` (`packages/website-builder/src/schemas/navigation.schema.ts`):
- Supports up to 40 top-level links and nested dropdown `children` (up to 16 child items per parent).
- Supports `kind` (`"internal" | "external" | "login" | "cta"`), `enabled`, `order`, `openInNewTab`, and safe badge text.

## URL Safety & Unpublished Page Filtering

1. **Input validation**: `isSafeHref()` allows only relative internal paths starting with `/` (rejecting protocol-relative `//`), URL hash fragments (`#section`), or explicit `https://` URLs. `javascript:`, `vbscript:`, `http://`, and `data:` links are rejected.
2. **Runtime navigation filtering**: `resolvePublicNavigation()` (`packages/website-builder/src/navigation/navigation-engine.ts`) sorts enabled items deterministically, marks active items (`aria-current="page"`), and in `mode === "published"` automatically suppresses internal links targeting pages not present in the school's published snapshot (`publishedPageSlugs`), while keeping `/login` routed to the centralized portal login redirect notice.
3. **Accessible interactions**: `HeaderDesktopNav` provides keyboard-dismissible (`Escape`) dropdown submenus with `aria-expanded`, and `HeaderMobileDrawerControl` provides a touch-friendly responsive mobile drawer (`aria-controls`, `Escape` dismiss).
