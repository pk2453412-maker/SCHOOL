# iPhone PWA verification

- **Manifest generator unit tests:** PASS (`packages/app-generator` white-label tests passed inside the 61-test focused suite).
- **Root manifest (`/manifest.webmanifest`):** PASS — returned HTTP 200 (`application/manifest+json`, `display: "standalone"`, `start_url: "/portal/self-service"`).
- **School-scoped manifest (`/app/<slug>/manifest.webmanifest`):** HTTP 404 in `arclivo_qa` because no active published iPhone PWA release row (`school_application_releases` / `active_iphone_release_id`) is seeded for the fictional school.
- **Mobile-responsive web UI (Chromium 390×844 / 320×700):** PASS across all 17 Librarian routes with zero horizontal overflow.
- **Physical iPhone Safari, installed standalone PWA mode, iOS camera scanning, and push delivery:** **BLOCKED / NOT TESTED** (no physical iPhone hardware available). No native iOS IPA exists or is claimed.
