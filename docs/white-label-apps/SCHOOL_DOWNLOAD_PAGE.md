# School download page

Use `https://<verified-school-host>/download-app`. Separate Android and iPhone options stay visible. The page gets school and approved logo/theme from the published website snapshot. Android availability comes from its active release and registered artifact. The iPhone link uses the published PWA’s recorded origin. Desktop visitors can scan a first-party QR code. Device detection controls recommendations only.

The JSON endpoint `GET /api/v1/public/school-app` returns public metadata and availability with private, no-store cache headers. A draft, disabled, or retired application does not become downloadable from a configuration change.
