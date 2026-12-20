# 15 — Functional Test Report

## Executed Automated Tests
| Suite | Command | Result |
|---|---|---|
| Full Vitest (`self-service/`, `packages/library/`, `packages/portal-core/`) | `pnpm vitest run apps/web/src/features/self-service/ packages/library/ packages/portal-core/` | **PASS — 23/23 files, 68/68 tests** |
| New `packages/library/src/barcode/barcode.test.ts` | Included above | **PASS — 8/8 tests** (Code 128B round-trip decode across 5 identifiers, corruption detection, non-ASCII guard, accession patterns, CSV parsing/ISBN validation/formula neutralization) |
| New `apps/web/src/features/self-service/LibrarianPortalPhase2.test.ts` | Included above | **PASS — 3/3 tests** (Phase 2 route coverage & titles, vector `pdfkit` barcode PDF `%PDF-` >1.5KB, UTF-8 BOM Hindi CSV + PDF report export) |
| ESLint (Phase 2 scope + dev preview harness) | `pnpm --filter @arclivo/web exec eslint ...` | **0 errors**, 1 intentional logout warning (`LibrarianHeader.tsx`) |
| TypeScript (`tsc --noEmit`, filtered to Phase 2 & related library files) | `pnpm --filter @arclivo/web exec tsc --noEmit 2>&1 \| Select-String ...` | **0 matching errors** |
| Physical Code 128B PDF artifact | `pnpm exec tsx --conditions=react-server ...` | **PASS — `sample-barcodes-A4_3x8.pdf` (`3,868 bytes`, `%PDF-1.3`)** |

## Blocked / Not Tested
| Check | Status | Exact Reason |
|---|---|---|
| Live authenticated PostgreSQL E2E (catalog → acquisition → issue → overdue → stock check → Student/Parent sync) | **BLOCKED** | Dev DB (`127.0.0.1:55432`) has 0 seeded schools; QA Compose DB (`127.0.0.1:55433`) is offline. |
| Full production `next build` | **NOT TESTED** | Pre-existing unrelated TS errors remain in `apps/web/src/app/(portal)/portal/hr/*/page.tsx` and `sales-workspace.test.ts`. |
| Physical USB/Bluetooth barcode scanner & physical printer | **NOT TESTED** | No physical hardware attached. |
