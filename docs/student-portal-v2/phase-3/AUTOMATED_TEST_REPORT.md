# Automated Test Report — Student Portal 2.0 (All Phases)

| Suite / Command | Files Passed | Tests Passed | Failures | Exit Code |
| --- | --- | --- | --- | --- |
| `pnpm vitest run apps/web/src/features/self-service/ packages/portal-core/ packages/library/ packages/lms/ packages/attendance/ packages/examinations/` | 26 / 26 | 73 / 73 | 0 | 0 |
| `pnpm --filter @arclivo/mobile test` | 22 / 22 | 95 / 95 | 0 | 0 |
| `pnpm vitest run --config vitest.documents.config.ts` | 1 / 1 | 1 / 1 | 0 | 0 |
| `pnpm vitest run --config vitest.security.config.ts tests/security/student-document-studio-security.test.ts` | 1 / 1 | 8 / 8 | 0 | 0 |
| `pnpm vitest run --config vitest.security.config.ts tests/security/website-portal-v2.test.ts` | 1 / 1 | 2 / 2 | 0 | 0 |
| `pnpm vitest run apps/web/src/server/lms/` | 1 / 1 | 2 / 2 | 0 | 0 |
| `pnpm vitest run --config vitest.visual.config.ts` | 1 / 1 | 10 / 10 | 0 | 0 |
| **Total Automated Suites Executed** | **53 / 53** | **191 / 191** | **0** | **0** |

## Static Analysis & Type Safety
- **ESLint** (`src/features/student-portal/`, `src/app/(self-service)/portal/student/`): **0 errors** (2 intentional sign-out `window.location.assign("/login")` warnings matching existing `AccountMenu.tsx`).
- **TypeScript** (`tsc --noEmit` filtered to all Student Portal V2 files): **0 errors** (11 pre-existing unrelated errors in `apps/web/src/app/(portal)/portal/hr/*/page.tsx` and `apps/web/src/server/marketing/sales-workspace.test.ts`).

## Blocked / External Checks
- **Live PostgreSQL E2E (`SPS-DEMO-001`)**: BLOCKED (`127.0.0.1:55432` has 0 schools; isolated QA Compose DB `127.0.0.1:55433` is offline).
- **Physical Android / iPhone PWA / Physical Print**: NOT VERIFIED (external hardware required).
