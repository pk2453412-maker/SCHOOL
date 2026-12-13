# Development Testing & Verification — Phase 17 Student Management

## Executed Automated Verification
1. **Phase 17 Unit, Integration, Privacy, Security & UI Suite (`packages/website-builder/vitest.phase17.config.ts`)**:
   - `packages/students/tests/students-core.test.ts` (**7 tests passed**): lifecycle state transitions, billable student accounting (`ACTIVE`, `ON_LEAVE`, `PENDING_ADMISSION`), admission number formatting, weighted duplicate matching (no auto-merge on matching surname), granular guardian relationship permission checks & revoked block, CSV + pure-Node OOXML `.xlsx` round-trip parsing preserving leading zeros (`"005"`, `"06270"`) and formula-injection escaping (`'=...`), real `pdfkit` ID card / certificate / report `%PDF-` Buffer generation, custom field validation, and honest `DEFERRED_NO_SMTP` worker handling.
   - `tests/phase17/admissions-lifecycle.test.ts` (**3 tests passed**): atomic Phase 14 application conversion + double-click `ALREADY_CONVERTED` rejection (`409`), subscription quota enforcement (`STUDENT_CAPACITY_EXCEEDED`), lifecycle transition validation, internal branch transfer, and locked academic session promotion rejection (`SESSION_LOCKED`).
   - `tests/phase17/guardians-docs-cards-certs.test.ts` (**5 tests passed**): revoked guardian portal invite rejection, Phase 04 invitation without raw `verificationToken` leakage, self-sibling rejection, ELF executable disguised-file rejection (`INVALID_FILE_SIGNATURE`), certificate `APPROVED`-before-`ISSUED` enforcement, minimal public QR verification response for revoked cards, and completed bulk import re-run rejection (`IMPORT_ALREADY_COMPLETED`).
   - `tests/phase17/security-isolation.test.ts` (**4 tests passed**): cross-branch student profile block (`BRANCH_FORBIDDEN`), missing `guardians.view` contact export block (`403`), sensitive default key policy block (`aadhaar_id`), and `writeAuditEvent` PII metadata key prohibition.
   - `tests/phase17/ui-components.test.tsx` (**4 tests passed**): `StudentCapacityIndicator`, `StudentTable`, 8-step `StudentAdmissionWizard`, 14-tab `StudentProfile` (including explicit unavailable Attendance/Fees/Exams/Homework tabs), `AdmissionApplicationViewer`, `BulkImportWizard`, `StudentIDCardPreview`, and `CertificatePreview`.
2. **Phase 16 ERP Regression Suite (`packages/website-builder/vitest.phase16.config.ts`)**: **5 test files passed, 20 tests passed** (covering updated registry counts `31` active + `16` planned widgets, `@arclivo/notifications` `buildStudentNotificationSeeds`, dashboard cache isolation, search security, and portal shell UI).
3. **Sibling Package Suites**:
   - `@arclivo/website-builder`: **11 test files, 53 tests passed**.
   - `@arclivo/billing`: **4 test files, 22 tests passed**.
   - `@arclivo/domains`: **1 test file, 7 tests passed**.
   - `@arclivo/support`: **1 test file, 6 tests passed**.
4. **Type-Check, Syntax & Whitespace Checks**:
   - `packages/students/tsconfig.json` `tsc --noEmit`: **0 errors**.
   - Full workspace `ts.transpileModule` syntax sweep (`apps/`, `packages/`, `tests/phase17/`): **973 files checked, 0 syntax errors**.
   - `git diff --check`: **clean (exit code 0)**.

## Live Database, Dependency & Build Blockers (Verified Pending)
- `packages/database/src/student-isolation.test.ts` written for live PostgreSQL RLS verification (`students`, `student_guardians`, `student_documents`, `student_identity_cards`, `student_certificates`) but requires `TENANT_TEST_DATABASE_URL` and running migration `20261220000100_student_management_and_lifecycle` against a provisioned PostgreSQL instance.
- `prisma validate`, `prisma generate` (to add Phase 14–17 delegates into `packages/database/generated/client`), `apps/web/node_modules` linking (`pnpm install`), ESLint across the full monorepo, and `next build` cannot run offline without `@prisma/engines` / workspace dependencies installed.
- Redis live BullMQ worker runtime (`arclivo-students`) and Playwright headless browser E2E require provisioned Docker/Redis/Next server runtime.
