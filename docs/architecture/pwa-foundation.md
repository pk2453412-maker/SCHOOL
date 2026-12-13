# PWA foundation

The Next.js manifest route sets the application name, standalone display, start route `/portal/self-service`, and the public vector icon `public/arclivo.svg`. Root metadata declares the manifest, icon, and Apple web app fields. `PwaServiceWorkerRegistration` registers the existing push-capable `/sw.js` after page load.

The worker caches only the public app icon, a generic offline page, and immutable `/_next/static/` assets. It bypasses HTML, API responses, private files, and authenticated portal data. Network navigation failures show the generic offline page; it includes no private records. Old `arclivo-static-*` caches are removed on activation. Push event display and click routing are present, but web-push subscription management and server credential configuration are not included here. Measured install/browser validation is still outstanding.

Do not add private financial, academic, payroll, guardian, or identity responses to Cache Storage.
