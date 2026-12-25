# School Admin UI audit

## Static review

- The website uses the shared `SchoolPortalLayout` with a sticky desktop sidebar (visible at the large breakpoint), a mobile navigation drawer, a responsive header, school search, and a `min-w-0` main region.
- The admin portal navigation is filtered by the role template, permissions, school status and enabled subscription features.
- PWA pages use the same web portal routes. The service worker source caches the app icon, offline page and immutable Next static assets; it bypasses HTML, API responses and private files.
- Android admin navigation has five bottom tabs (Home, People, Manage, Approvals, More), plus the Operations and role-workspace screens. Permission capability gates hide or deny parts of the navigation.
- The confirmed PWA launch issue is tracked in `BUG-TRACKER.md`.

## Visual verification status

No authenticated browser or Android device session was available, so 360 px, 390 px, 768 px, 1024 px, 1366 px and 1920 px layouts were not measured. No screenshot evidence was captured. The screenshot folders remain empty rather than containing fabricated or source-only images.

| Area | Source review | Runtime visual review | Confirmed UI defect | Status |
| --- | --- | --- | --- | --- |
| Website portal shell | Complete for shell and navigation structure | Not run | None confirmed | Blocked for viewport evidence |
| PWA install and offline state | Manifest, service worker and offline page inspected | Not run | PWA start URL fixed | Blocked for browser evidence |
| Android admin shell | Tabs and screen routes inspected; targeted component tests passed | Not run | None confirmed | Blocked for device evidence |

## Improvements

- Corrected the shared PWA manifest entry point so an authenticated admin opens the role-aware school portal.
- No broad visual redesign was made without runtime evidence.
