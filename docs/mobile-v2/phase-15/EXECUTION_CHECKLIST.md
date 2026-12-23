# Phase 15 execution checklist

## Baseline

- [x] Inspect the repository instructions, stack, workspace and lockfile, environment templates, build and CI entry points, release architecture, QA scripts and phase reports.
- [x] Record the initial working tree. `main` matched `origin/main` and already had 41 modified tracked files and 128 untracked status entries, including Phase 12–14 work. Preserve them.
- [x] Identify the runtime stack. The web application and API use Next.js App Router, the worker uses BullMQ, persistence uses PostgreSQL and Prisma, and Android uses Expo and React Native. The iPhone app is a school-scoped Next.js PWA.
- [x] Start full baseline Vitest suites, Prisma generation and workspace type checks. Baseline mobile run completed 396 tests with two driver suites blocked by missing Expo packages. The first Android export failed resolving `expo-location`.

## Execution

- [x] Generate source inventories for 32 registered roles, 1,524 web page/API routes, 382 mobile screens, 268 test files and 1,549 feature records. Evidence lives under `artifacts/qa/phase-15/inventory/`.
- [x] Initialize a separate PostgreSQL 18 instance on loopback port 55499, verify the QA marker with a non-superuser runtime role and apply the full migration chain. The restricted-role regression suite and backup restoration have separate acceptance gates.
- [x] Create all three specified schools via the platform wizard and provision repeatable fictional branch, session and persona fixtures.
- [x] Verify mobile login, session bootstrap, dashboards and logout for 25 personas at each specified school. A wrong-school sign-in is rejected for each fixture owner. Full permission variations remain open.
- [x] Verify branded manifests, icons and school-scoped cache entries in Chromium and decode the three school QR posters.
- [ ] Verify public download retrieval through the configured release console and matching HTTPS school domains.
- [x] Export the shared Android Hermes bundle and build all three branded APKs in release mode with the local QA signature. Verify direct first launch after clearing app data and fictional owner login through Executive Overview on the local Android emulator. Physical device and production signing acceptance remain open.
- [x] Verify student and HR document generation, representative print layouts and the existing calculation cases.
- [ ] Complete the site-wide localization, theme, accessibility and offline recovery acceptance criteria.
- [ ] Run applicable browser, visual and accessibility suites and capture evidence from the functioning app.
- [x] Run the Next.js and worker production builds, Expo regression, and production-mode browser and API tests against isolated QA.
- [x] Publish local test evidence, the verified completion matrix and the release decision. Record external dependencies and uncovered functionality.

Raw logs and generated artifacts go into `artifacts/qa/phase-15/`. The test environment uses fictional records and loopback services. Production changes, external delivery, live payments and store publication are outside this execution.
