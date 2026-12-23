# Release acceptance checklist

Production deployment, public store publication, live messages, and externally processed payments were outside the authorized Phase 15 execution. The items here reflect the release gates requested in the phase specification.

| Gate | Evidence required |
| --- | --- |
| School onboarding | Create, activate and sign in to each school through the supported workflow. Verify owners, admins, branches, current and historical sessions, academic structure, staff, students, guardian links, entitlements, and website and app identity. |
| Data isolation | Pass the restricted PostgreSQL tests and supported school, branch, role and guardian scope workflows. Keep fixture bootstrap credentials separate from application runtime. |
| White-label | Compare all three branding configurations, independently generated apps, icons, portal links, PWA identities, caches, public distribution states and QR destinations. Measure the effects of updating one school's branding. |
| Android | Verify a fresh native APK for each school, application ID, version, assets, controlled signing, first launch, login, sign-out, update and concurrent installation. Keep release keystores and credentials outside Git and QA storage. |
| iPhone | Verify real Safari Home Screen installation, standalone lifecycle, safe areas, keyboard, camera, uploads and downloads, updates and offline recovery on an iPhone. |
| Documents | Validate amounts against source records and render the actual receipts, payslips, report cards, certificates, passes, labels and QR posters. Check fonts, branding, page flow and accessibility independently. |
| Workflows | Run the requested cross-role journeys and their rejection, cancellation, conflict and retry variants on fictional PostgreSQL records. |
| Operational readiness | Verify isolated staging, TLS and hostname mapping, storage access, queue delivery, monitoring and recovery. Run controlled load checks at representative dataset sizes. |

## Environment and recovery

- For Android emulator acceptance, start the isolated QA web server with `node --env-file=artifacts/qa/phase-15/native.env scripts/qa/start-web.mjs --serve --android-emulator`. This enables the emulator host alias for QA API routing. The fresh install verifier grants the test package local network access on Android 17 so it can reach that alias.
- Use `scripts/qa/phase15-android.ps1 -UseNativeTemplate` to export branded APKs for the local x86_64 emulator. The native template builds in release mode so the app opens its bundled JS directly and signs with the isolated QA key. Use `scripts/qa/phase15-android-verify.ps1 -Login` to exercise a fresh launch and school owner sign-in. The verifier clears app data for the designated QA packages on the supplied emulator.
- Use the repository's [QA environment template](../../../.env.test.example), [QA commands](../../qa/QA_COMMANDS.md) and [database isolation instructions](../../development/database-migrations.md). The Phase 15 QA database was a separate PostgreSQL 18 cluster bound to `127.0.0.1:55499`. Redis was isolated in WSL on loopback port `56380`. The web QA service used port `3001` and `storage/qa/phase-15`.
- The local environment file and fictional QA accounts are Git-ignored. Record variable names only in release documentation. Use a dedicated QA database instance marker and require a non-superuser runtime role before running QA application scripts.
- Before changes to a real environment, follow the existing [production Compose runbook](../../deployment/docker-production.md) and validate database plus storage backup restoration using the committed restore configuration. Retain the reviewed migration history and perform the rollback rehearsal in a dedicated recovery environment.
- Required production owners must supply the scoped PostgreSQL runtime, migration and auth URLs, `REDIS_URL`, `AUTH_SECRET`, storage configuration, verified domains and TLS, approved Android signing references and requested provider credentials. External provider and recovery verification need staging authorization and evidence.
