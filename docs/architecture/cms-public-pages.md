# Dynamic 26 Public Page Types & Nested Routes

## Centralized Public Route Resolution
All tenant websites serve traffic through one centralized Next.js App Router dynamic page at `apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx` delegating to `PublicCmsDynamicPageView`.

Hostname verification runs through `resolvePublicDomain` (`x-arclivo-public-hostname`) so client-supplied paths or query strings cannot spoof another school.

## Supported 26 Canonical Public Page Types
Registered via `allPhase14PageTypes` across `@arclivo/website-builder` and `@arclivo/cms`:
1. Home (`/`)
2. About (`/about`)
3. Principal's Message (`/principal-message`)
4. Director's Message (`/director-message`)
5. Management (`/management`)
6. Teachers (`/teachers`)
7. Academics (`/academics`)
8. Curriculum (`/curriculum`)
9. Admissions (`/admissions`)
10. Online Admission (`/apply`)
11. Fee Structure (`/fee-structure`)
12. Facilities (`/facilities`)
13. Infrastructure (`/infrastructure`)
14. Photo Gallery (`/gallery`)
15. Video Gallery (`/videos`)
16. Events (`/events`)
17. Notices (`/notices`)
18. Achievements (`/achievements`)
19. School Calendar (`/calendar`)
20. Downloads (`/downloads`)
21. Mandatory Disclosure (`/mandatory-disclosure`)
22. Careers (`/careers`)
23. Alumni (`/alumni`)
24. Contact (`/contact`)
25. Privacy Policy (`/privacy-policy`)
26. Custom Pages (`custom`, configurable non-reserved slug)

## Nested Public Detail Routes
`resolvePublicDynamicRoute` resolves approved detail views without creating per-school routes:
- `/notices/[slug]`
- `/events/[slug]`
- `/gallery/[albumSlug]` (joins `gallery_items` against `website_media_references` requiring `approved_for_public = true` and consent `NOT_REQUIRED` or `VERIFIED`)
- `/careers/[jobSlug]`
