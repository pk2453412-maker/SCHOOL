# Known Limitations at Phase 30

This file records verified limits at the 2026-12-13 audit checkpoint. It is not a list of hypothetical risks.

- The complete monorepo lint command fails in `@arclivo/web` with 463 errors and 98 warnings.
- The web typecheck requires an 8 GB Node heap; the root monorepo typecheck now passes with that setting.
- The production web build passes locally, but Docker images, Compose validation, and Linux staging were not available.
- The database schema validates, but five existing required-field `SetNull` relation warnings remain.
- The tenant database URL is not configured. 29 database test cases were skipped; restricted runtime RLS is unverified.
- `docker`, `nginx`, and a live PostgreSQL readiness client are unavailable in this Windows workspace. Compose/Nginx validation and staging deployment are unverified.
- No production VPS, DNS zone, certificate provider, payment credentials, messaging credentials, or backup destination was provided.
- `pnpm install` reports peer/deprecation warnings for ESLint, `@testing-library/jest-dom`, `lucide-react-native`, and five transitive packages; these need a reviewed compatibility update.
- No backup restoration, load test, measured capacity, or live monitoring/alert delivery was verified.
- Android and iOS source and unit tests pass, but native signed builds, device tests, and marketplace reviews remain open.
- Root scripts for `test:integration`, `test:e2e`, `test:tenant`, and `test:financial` are not defined. Unit/security/database/mobile scripts are present.
- Code-level implementation breadth is not evidence of complete workflows; see the phase classification in [release readiness](RELEASE_READINESS.md).
