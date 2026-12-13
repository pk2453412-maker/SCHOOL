# Shared-device security

Portal data API calls use same-origin cookies and `cache: "no-store"`. The service worker excludes HTML, API data, private downloads, and authenticated responses. Workspace changes clear TanStack Query caches before refreshing the server context. The account menu reuses the existing session/account actions.

Current gaps: no portal-specific inactivity warning, device/session management screen, verified shared-device logout test, explicit child-switch cache purge because a dedicated child selector is not present, or mobile browser session integration test. Do not persist sensitive portal response objects in local storage, IndexedDB, or service-worker caches. Schools must continue to apply their approved shared-device and session policies.
