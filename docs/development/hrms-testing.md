# HRMS Testing & Verification Strategy

Phase 18 HRMS verification is structured across four targeted suites executed via `packages/website-builder/vitest.phase18.config.ts`:

1. `packages/hrms/tests/hrms-core.test.ts` — Lifecycle & recruitment state machines, circular department & reporting hierarchy guards, BigInt minor-unit compensation & overlap detection, AES-256-GCM bank encryption & masking, weighted duplicate scoring, CSV/XLSX formula & leading-zero protection, `pdfkit` PDF generation (Offers, ID cards, Certificates), and BullMQ strict payload validation.
2. `tests/phase18/employees-org-and-security.test.ts` — Server authorization, branch isolation, salary gating on profile & exports, capacity reservation limits, circular DB checks, and global search adapter verification.
3. `tests/phase18/recruitment-contracts-compensation.test.ts` — Candidate-to-employee atomic conversion + duplicate lock, compensation period overlaps, encrypted bank masking & audited decrypt, immediate tenant-scoped separation access revocation, file signature validation, ID card QR minimal payload, and experience certificate generation.
4. `tests/phase18/ui-components.test.tsx` — React Testing Library checks for `EmployeeTable`, `EmployeeRegistrationWizard`, 18-tab `EmployeeProfile`, `MaskedBankDetails`, `RecruitmentBoard`, and `/dev/hrms` multi-school playground.
5. `packages/database/src/hrms-isolation.test.ts` — Live PostgreSQL `FORCE ROW LEVEL SECURITY` verification across two schools (auto-skips cleanly when `TENANT_TEST_DATABASE_URL` is unset).
