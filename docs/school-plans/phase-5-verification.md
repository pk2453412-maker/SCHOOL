# School plans · Phase 5 verification

## Run results · 29 December 2026

The production web build passed compilation, type checking and generation of all 596 static pages. The final standalone server ran on loopback against a disposable QA database. No live school, provider or deployment was changed.

| Check | Observed result |
| --- | --- |
| Web, billing, permissions and database regression | 122 passed across 27 files |
| Security suite | 40 passed across 7 files |
| Mobile suite and TypeScript | 586 passed across 71 files and type checking passed |
| Browser builder | Saved and reloaded a role, single-seat limit, duty and trial. Verified 320, 390 and 1360 pixel layouts |
| Browser PWA | Chromium, Firefox and WebKit passed the HTTPS manifest, cookie session, service worker, cache isolation and offline checks with a local test certificate |
| Android | Installed the QA release build on an emulator. Opened the teacher's library desk, observed automatic navigation after revocation and sign-in after expiry |
| iOS | Hermes bundle exported. No signed native iOS build or device test |
| Subscription | Two distinct QA accounts recorded and approved a manual payment. Original paid subtotal INR 3,250.50, renewal draft INR 3,500.75. Cancellation blocked invoicing until renewal was restored |
| School isolation | One trial expired with no future renewal. The other school remained active with its branded PWA manifest available |

The temporary database and emulator installation were removed after verification. Screenshots and test logs are local to `artifacts/qa/school-plan-phase5/`. The PostgreSQL driver emitted a deprecation warning about concurrent queries on one client. Review this before upgrading to pg 9.

## Environment

Use a fresh, isolated copy of the local QA database with fictional accounts, isolated storage, disabled outbound providers and test billing. The school plan tables require the following migrations in order.

- `20270517000000_school_access_plan`
- `20270518000000_school_role_capacity`
- `20270518000100_school_plan_assignment_scopes`

The web QA launcher uses the runtime database role and the separate auth resolver. Use a 10 GiB Node heap for this monorepo's production build on the Windows QA host. A 6.25 GiB heap ran out of memory during Next.js type checking. Keep type checking enabled.

## Automated regression checks

From the repository root, with local QA Compose running and seeded, run these commands in PowerShell.

```powershell
$env:RUN_SCHOOL_PLAN_QA = "1"
pnpm exec vitest run --maxWorkers=2 tests/qa/school-plan.integration.test.ts packages/permissions apps/web/src/features/platform apps/web/src/server/platform apps/web/src/server/school/website-entitlements.test.ts packages/billing apps/web/src/features/teacher-portal apps/web/src/server/mobile/mobile-core.service.test.ts apps/web/src/features/mobile-app-management apps/web/src/server/school/school-billing-gateway.service.test.ts
pnpm exec vitest run --config vitest.security.config.ts --maxWorkers=2
pnpm --dir apps/mobile test --maxWorkers=2
pnpm --dir apps/mobile typecheck
$env:NODE_OPTIONS = "--max-old-space-size=10240"
node scripts/qa/start-web.mjs --build
```

The PostgreSQL test rolls back all its writes. It verifies school and campus isolation, multiple duties, limits, stale submissions, negotiated rates, renewal changes during a trial, trial expiry, partial payment, self-approval rejection, repeat approval rejection, allocation and renewal amounts. The builder test requires renewed confirmation after a rate edit and preserves the draft after a failed save.

With the QA web server running on the configured loopback origin, run `node scripts/qa/school-plan-channels.mjs` while the fictional Sunrise teacher has an active custom plan with Teacher and Mobile app enabled. This checks the bearer and cookie sessions against the same plan, policy version and features. It compares the actual library API decision on both channels and verifies that the service worker displays the public offline fallback without caching private entries. It makes no plan changes.

For the standalone server, include `public` and the build's static assets alongside the generated server in the deployment package. Use the generated standalone `server.js` entry point. Use HTTPS for browser verification so secure authentication cookies are available in WebKit.

## Browser and device checks

Use disposable QA data for these steps. These flows persist invoices and school access changes in the selected test database.

1. Log in as the fictional Super Admin with two-factor authentication. In **Schools → Custom plan**, choose a published monthly plan, a 14-day trial and a negotiated amount of INR 3,250.50. Apply the small school preset. Create a circulation role with Return and View, set one seat, assign it to the teacher and add Issue as a teacher duty. Save, reload and check the saved selection. Verify a stale edit and a mismatched school ID are refused.
2. Sign in with the teacher on Android and in the portal. Check that the library desk has only the selected actions. Remove both duties while signed in. Expect both APIs to deny library requests. On the next access check the app returns to its home screen and the browser drops the private view.
3. On another school with a configured branded PWA, start a paid plan. Confirm the manifest disappears while payment is pending. Issue the invoice, record a manual test payment and approve with a different authorized account. Confirm payment. Verify the PWA returns, then disable and restore Mobile app to check the release follows the selection.
4. Change the new rate to INR 3,500.75, schedule cancellation and check that renewal invoicing is blocked. Restore renewal and create the next invoice. Check the original amount stays fixed, the renewal uses the new amount and duplicate billing is refused.
5. Check the portal with a registered service worker. Inspect Cache Storage for private API and portal entries. Disconnect and verify the public offline message. End the trial while the teacher is signed in. Verify that the other school remains active.

## Release scope

The Phase 5 fixes preserve the PostgreSQL transaction locks on commission collection, reversal, refunds and coupons while returning an integer Prisma can read. A cancelled trial keeps its renewal date empty when its duration changes. Reusing the identifier of a revoked responsibility rejects the submission and rolls back the change. Select the responsibility again to create a new assignment with its own history.

The Android QA application uses a distinct package ID, local endpoints and a QA signature. Keep it out of distribution. An iOS JavaScript bundle export does not validate a signed iOS application. Store signing, physical-device verification, payment provider configuration and production deployment are separate release steps.
