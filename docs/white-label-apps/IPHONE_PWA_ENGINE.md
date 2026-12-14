# iPhone PWA Engine

## Architecture

Arclivo School Cloud provides installable iPhone applications without App Store distribution or misleading IPA wrappers by rendering school-isolated Progressive Web Apps powered by the Phase 28 web portal infrastructure.

## Dynamic Per-School Endpoints

For each configured school slug (`/app/<schoolSlug>/`):

- `/app/<schoolSlug>/` & `/app/<schoolSlug>/launch` — School-locked PWA landing card showing brand colors, `180x180` Apple touch icon, school code, Safari Add-to-Home-Screen guidance, and portal sign-in link (`/login?schoolCode=...`).
- `/app/<schoolSlug>/manifest.webmanifest` — Dynamic JSON manifest (`id: "/app/<slug>/"`, `start_url: "/app/<slug>/launch"`, `scope: "/app/<slug>/"`, `display: "standalone"`, `theme_color`, `background_color`, `192`/`512`/`maskable-512` icons).
- `/app/<schoolSlug>/icons/[fileName]` — Dynamic PNG icons supporting `apple-touch-icon.png` (180x180), `icon-192.png`, `icon-512.png`, and `maskable-512.png` via Sharp logo compositing or `@arclivo/app-generator/assets` `renderBrandedPng`.
- `/app/<schoolSlug>/service-worker` — School-scoped Service Worker (`Service-Worker-Allowed: /app/<slug>/`).

## Host Verification & Cache Isolation

- `loadSchoolPwaRelease` enforces exact `domain.schoolSlug === schoolSlug` checks when served behind a verified custom domain host, returning `404` on cross-school host mismatches.
- The service worker isolates static caches under `arclivo-pwa-<slug>-v<assetVersion>`, excludes `/api/*`, `/portal/*`, `/admin/*`, `/school/*`, `/login`, `/activate`, `/logout`, and responds to `CLEAR_SCHOOL_CACHE` messages for shared-device cleanup.
