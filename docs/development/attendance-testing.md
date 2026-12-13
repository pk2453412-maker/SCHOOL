# Attendance Testing Guide (Phase 20)

- **Configuration**: `packages/website-builder/vitest.phase20.config.ts` executes core package tests (`packages/attendance/tests/attendance-and-leave-core.test.ts`) alongside Phase 20 integration, security, and React UI suites (`tests/phase20/`).
- **Commands**:
  - `.\packages\website-builder\node_modules\.bin\tsc.cmd --noEmit -p packages/leave/tsconfig.json`
  - `.\packages\website-builder\node_modules\.bin\tsc.cmd --noEmit -p packages/attendance/tsconfig.json`
  - `.\packages\website-builder\node_modules\.bin\vitest.cmd run --config packages/website-builder/vitest.phase20.config.ts`
- **Live PostgreSQL RLS Verification**: `packages/database/src/attendance-isolation.test.ts` runs against `TENANT_TEST_DATABASE_URL` when PostgreSQL and the restricted runtime role are provisioned.
- **Note**: Offline test suites run against `tests/phase20/db-mock.ts` in-memory Prisma/auth mocks when database credentials and workspace installs (`apps/web/node_modules`) are absent.
