# Phase 10 Release Checklist

## Decision: NOT READY

Do not accept real paying schools or deploy this Phase 10 result until the blocked gates below have evidence and are re-reviewed.

| Gate | Status | Evidence required |
| --- | --- | --- |
| Admin and Sales Partner portals | IMPLEMENTED BUT UNVERIFIED | Authenticated journeys, route/control coverage, role isolation and refresh persistence. |
| School onboarding and subscription | BLOCKED | QA PostgreSQL fixtures, create-to-activation and updated entitlement journey. |
| Payment and refunds | BLOCKED | Sandbox provider callbacks, approval separation, PDF output and idempotent persisted journals. |
| Commission and wallet | PARTIAL | Formula tests passed; reconcile full/refund/renewal journals, holding period, wallet and concurrent withdrawal. |
| Company finance | BLOCKED | Classified fixtures and source-ledger-to-P&L/balance-sheet reconciliation. |
| Migrations and database | BLOCKED | Isolated ledger comparison, fresh/upgrade migration run, RLS and tenant isolation. |
| Prisma generation | NOT VERIFIED | Successful generator exit and generated client compatibility. |
| TypeScript and lint | PARTIAL | Root lint passed with 0 errors and 134 warnings. The pre-rebase web type-check passed; post-rebase type-check needs fresh Prisma client generation for upstream Inventory Manager models. |
| Web production build | PARTIAL | Pre-rebase production build completed with 486 static pages and trace collection. Rebased tree has not been rebuilt. |
| Backup and restore | BLOCKED | Verified backup restored to a separate disposable DB with counts/relationships compared. |
| Android identities | PARTIAL | Three configs resolved and Metro export passed; three APK/AAB artifacts, signatures, install and coexistence remain open. |
| PWA | NOT VERIFIED | Authenticated Chromium/WebKit workflow, install/offline/update/isolation and physical iPhone evidence as applicable. |
| QA suite | PARTIAL | Unit/security/mobile suites passed; 19 files and 31 tests skipped in the recorded broad run, plus separate runs overlap. Database and E2E checks blocked. |
| External providers | CONFIGURATION REQUIRED | Approved sandbox/production credentials, legal merchant/provider setup, consent templates and callback domains. |
| DNS/HTTPS | CONFIGURATION REQUIRED | Authorized DNS, certificates, public-domain routing and health checks. No DNS was changed. |

## Safe deployment prerequisites

- Production and staging configuration files reviewed; runtime, migration, admin and backup credentials separated.
- Persistent storage, encrypted backup keys, tested retention and independent recovery environment configured.
- Payment, communications, domain and certificate features remain disabled until each provider is authorized and verified.
- Reviewed forward migrations applied by the dedicated migrator after a verified backup and preflight.
- Web/worker image build, health/readiness checks, error monitoring and rollback procedure completed in staging.
- No unresolved P0/P1 defects; independently verify ledger balances and tenant boundaries before accepting funds.

See [deployment guide](PHASE_10_DEPLOYMENT_GUIDE.md) and [final QA report](PHASE_10_FINAL_QA_REPORT.md).
