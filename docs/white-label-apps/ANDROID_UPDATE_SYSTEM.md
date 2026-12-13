# Android update system

A branded build embeds its school distribution origin. `GET /api/v1/mobile/app-update` matches the verified hostname and Android identifier and compares installed and published version codes numerically. The response exposes public release notes, checksum, size, and the approved school's download page. The platform distribution policy endpoint can set a minimum supported release or require the latest eligible build.

The native prompt hands off to the approved school website. The browser displays transfer progress and Android owns installation confirmation. Existing package and signing identities must remain stable across upgrades. The physical upgrade and data retention flow is still unverified.

Runtime school records and enabled API modules can change independently of APK builds. Native icon, permission, package-level configuration or dependency changes require a signed APK with a new version code. Web interface changes use the deployed web app and PWA release process.
