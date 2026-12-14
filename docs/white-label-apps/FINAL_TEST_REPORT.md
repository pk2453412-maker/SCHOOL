# Final test report

Local verification on 14 December 2026.

## Updated Local Verification Checkpoint (Windows 11 Host — 2026-12-14)

- `pnpm db:validate && pnpm db:generate` (against local `DATABASE_MIGRATION_URL` string, no live DB connection for schema generation): **Exit 0**, Prisma Client `7.10.1` generated cleanly.
- Focused White-Label Vitest (`release-policy`, `white-label-phase1`, `white-label-phase2`, `mobile-apps.service`, `android-download`, `installation-poster`, `phase2-distribution`, `policy-evaluator`): **8 files / 38 tests passed (0 failed, 0 skipped)**.
- Workspace TypeScript (`tsc --noEmit` across `@arclivo/app-generator`, `@arclivo/permissions`, `@arclivo/mobile`, `@arclivo/worker`, and `@arclivo/web` with `NODE_OPTIONS=--max-old-space-size=8192`): **Exit 0**.
- Focused ESLint on white-label web implementation (`apps/web`): **Exit 0 (0 errors, 0 warnings)**.
- Production Next.js Webpack build (`apps/web`, `next.cmd build --webpack`, `NODE_OPTIONS=--max-old-space-size=8192`): **Exit 0** (`Compiled successfully in 89s`, `Finished TypeScript in 66s`, `Generating static pages (226/226) in 7.0s`).
- Security Vitest (`vitest.security.config.ts`): **5 files / 28 tests passed**.
- Root Vitest (`vitest run --maxWorkers=2 --testTimeout=30000`): **84 files / 356 tests passed**, **19 files / 30 database-gated tests skipped** (`TENANT_TEST_DATABASE_URL` unavailable on host).
- Mobile Vitest (`apps/mobile`, `vitest.config.ts`): **6 files / 20 tests passed**.
- Mobile Android Hermes bundle export (`apps/mobile/../../node_modules/.bin/expo.cmd export --platform android`): **Exit 0** (3,176 modules bundled).
- `bash` was unavailable on this shell (`bash=unavailable`), and `java`/`javac`/`keytool`/`gradle`/`apksigner`/`adb`/`ANDROID_SDK_ROOT`/`docker` remain absent (`runAndroidBuildPreflight` reported `androidBuildReady: false`, `signingReady: false`).

## Blocker-resolution verification (Prior Linux/Postgres Host Run)

| Command or check | Result |
| --- | --- |
| `pnpm db:migrate:deploy` | Exit 0. All 47 migrations applied to empty isolated PostgreSQL 17 using the restricted migration login. The history guard accepted the applied chain and refused a simulated historical checksum mismatch. An upgrade from an externally applied historical chain remains uncertified |
| `pnpm db:seed` | Exit 0. Seven fictional ERP schools seeded |
| `pnpm test:database` | Initial enabled run exited 1 with 48 passes, 12 failures and three cases blocked by fixture setup. Final run with all URLs and 60-second limits exited 1 with 53 passes, seven failed cases and three blocked by setup. Concurrent numbering, finance and payroll, student, analytics, and restricted three-school publication passed. Public draft visibility assertions passed before a website fixture cleanup error |
| `pnpm lint` | Exit 1. The final workspace run reported 74 web errors and 100 warnings, down from 466 initial errors. Twenty-four workspace tasks passed. Focused ESLint passed on the async view repairs, immutable declarations and mobile administration details panel |
| `pnpm db:generate` | Stopped after prolonged CPU use before generation completed. The existing generated client supported the local database verification |
| `pnpm --filter @arclivo/web build` | Serial retry exited 1. Webpack compilation finished in 4.8 minutes with an optional BullMQ Valkey client warning. Next.js then exhausted a 4 GiB Node heap during its built-in TypeScript check. There is no verified standalone production artifact |
| `pnpm --filter @arclivo/web typecheck` | Stopped under host memory pressure before TypeScript completed. Complete workspace type-check also requires a successful Prisma generation |
| `pnpm --filter @arclivo/worker build` | Exit 134. TypeScript exhausted the configured 3 GiB Node heap |
| Native TypeScript web and worker diagnostics | Exit 0 for each after repairs, using disposable configurations without the removed `baseUrl` option and the existing generated client. The configured workspace commands remain open |
| Mobile and generator TypeScript | `pnpm --filter @arclivo/mobile typecheck` and `pnpm exec tsc --noEmit --project packages/app-generator/tsconfig.json` exited 0 |
| `pnpm test --maxWorkers=2 --testTimeout=30000` | Exit 0. 338 passed and 30 database-gated cases skipped. See the enabled database runs above |
| Focused parent portal regression | Exit 0. Seven tests passed on attendance, documents, finance and learning |
| `pnpm test:security --maxWorkers=1 --testTimeout=30000` | Exit 0. All 28 tests passed. An earlier run hit the default timeout in the storage directory test |
| `pnpm test:mobile` | Exit 0. All 17 tests passed |
| Android preflight and build entry point | Bash syntax checks passed. Workspace preflight found Expo CLI 58.1.25, JDK 17, and no Android SDK. The actual shell build exited 2 at the SDK and Java environment check before creating a build workspace |
| Isolated PostgreSQL physical backup and restore | Exit 0. The alternate-port instance recovered the three app records and 47 migration records. A separate QA keystore copy reproduced the source certificate fingerprint. No APK or branding storage was available for a full restore |
| Android signing, verification and installation | Zero signed APKs. No signature, device or update result |
| School download and iPhone pages | No deployed URLs. Fixture-level routes and manifests have prior evidence below. Installed authentication and update remain open |
| Redis, staging and production | No live worker acceptance, staging rollout or production deployment |

The root package exposes `test`, `test:database`, `test:security` and `test:mobile`. The database suite includes integration and tenant probes. A separate browser end-to-end acceptance run remains open. See the per-case [blocker report](FINAL_BLOCKER_RESOLUTION.md).

## Earlier Phase 2 verification

| Check | Evidence |
| --- | --- |
| Dependency lock | Frozen workspace install succeeded with the pinned lockfile |
| Prisma validation | Passed with the repository’s referential-action warnings |
| PostgreSQL 17 | The original white-label migration and four Phase 2 migrations applied directly on an isolated database with the restricted migration login |
| Full migration deploy | Blocked by the existing `20261212000100_support_operations` migration. PostgreSQL error 42830 identifies a foreign key to `ticket_messages(id, ticket_id)` without the required matching unique constraint |
| Restricted-role release test | Passed for Sunrise, Oxford and Hillside. Verified independent package and PWA identifiers, school isolation, stale locks, scheduled publication using the release transaction, and immutable snapshots |
| Security and mobile tests | 28 security tests and 17 mobile tests passed. The mobile and app-generator TypeScript checks passed |
| Workspace unit suite | Final run passed 338 tests across 79 files. Thirty tests were skipped. The run used `pnpm exec vitest run --maxWorkers=2 --testTimeout=30000`. Earlier runs hit website-editor or LMS worker timeouts |
| Poster | One A4 page, visually checked at 144 dpi, and the rendered QR decoded to the expected fictional HTTPS URL |
| Focused distribution, website builder and LMS rerun | 21 passed, including the LMS files affected by the full-suite worker timeout. The app tests generated three fictional-school manifests. The HTTP handler streamed fixture bytes with 206 ranges and rejected a different school, modified bytes and a mismatched owner |
| Full lint | Failed in the web workspace. Existing violations include variable declarations in the website-media service. A focused distribution lint run passed |
| Prisma generation and full web type-check | Prisma client generation was stopped after prolonged CPU use without completion. Web type-check exhausted V8 heap at both the default and a 4 GiB limit |
| Production web build | Webpack exhausted the configured 3 GiB heap during compilation |
| Android and iPhone | Zero signed APKs verified or installed. Zero school PWAs published or installed on an iPhone. No SDK, emulator, or physical test phones were available |
| VPS configuration | Docker Compose 5.6.0 validated development, production, staging and restore definitions with environment resolution disabled. Web and worker APK roots matched. Nginx 1.30.9 parsed the changed private-storage rules in an isolated configuration. Bash syntax-check passed. Linux service startup, HTTPS, Redis worker operation, deployment and backup restore were not exercised |

The PostgreSQL fixtures use reserved `.example.test` names and are removed by the test. These are database identity checks, with no live school website or native artifact claimed. The PDF fixture is for local verification. Browser and device runs must use a staging host with the actual approved school identities and sessions.
