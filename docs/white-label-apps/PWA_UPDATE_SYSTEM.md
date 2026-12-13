# PWA update system

The stable manifest ID and service worker scope are `/app/<schoolSlug>/`. The launch path is `/app/<schoolSlug>/launch`. The approved release snapshot binds the manifest to its origin. A new release changes the script response and triggers the standard browser waiting-worker lifecycle.

Only the launch shell mounts the update prompt. A manual Update action activates the waiting worker and reloads the launch page. Later leaves it waiting. No private data or forms are cached by this worker, and it never forces a reload on a portal page. The launch screen hands off to the central school portal. Full same-origin installed ERP, browser/device verification, and an approved asset rollback drill remain open.
