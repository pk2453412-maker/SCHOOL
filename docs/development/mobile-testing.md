# Mobile Testing & Verification Matrix

## Executed Automated Suites
- **`apps/mobile/vitest.config.ts` (`vitest run`)**:
  - `src/features/school/school-discovery.test.ts`: Public school code normalization, discovery response validation, relative URL rules.
  - `tests/mobile-auth-session.test.ts`: Concurrent 401 single-flight refresh rotation, revoked-session cache cleanup, anti-escalation role & child guards.
  - `tests/mobile-security-isolation.test.ts`: Unsafe deep-link/QR scheme blocking, prohibited offline storage category guards, cross-user draft purge (`purgeAllOtherUsersOperations`), diagnostic redaction, hex accent validator.
  - `tests/mobile-offline-sync.test.ts`: Idempotent draft queue updates, sync conflicts (`CONFLICT`), rejected payloads, network drop preservation.
  - `tests/mobile-three-schools-journeys.test.ts`: 3-school demonstration (`SUNRISE`, `GVA`, `NDS`) covering distinct accents, English & Hindi localization, INR formatting, module gating, and workspace route mapping.
- **Shared Package & Auth Suites**:
  - `packages/api-client/src/index.test.ts`: 5 tests passing.
  - `packages/portal-core/src/index.test.ts`: 5 tests passing.
  - `packages/auth/src/`: Auth validations and password services.
  - `packages/permissions/src/engine/policy-evaluator.test.ts`: Phase 29 `platform.mobile.*` and `school.mobile.*` RBAC verification.
  - `apps/web/src/server/mobile/mobile-core.service.test.ts`: Server QR sanitization and safe public mobile config verification.

## Requires External Runtime Infrastructure (Not Executed Here)
- `packages/database/src/mobile-isolation.test.ts`: Real PostgreSQL RLS tenant isolation across `mobile_*` tables requires applying migration `20270404000100_enterprise_mobile_platform` against live PostgreSQL with `TENANT_TEST_DATABASE_URL` configured.
- Physical Android emulator/device APK run & macOS/Xcode iOS Simulator `.ipa` run require Android SDK/JDK and macOS/Xcode respectively.
- Sandbox payment confirmation with live Razorpay/Cashfree webhook roundtrips and real push notification delivery require merchant sandbox & FCM/APNs credentials.
