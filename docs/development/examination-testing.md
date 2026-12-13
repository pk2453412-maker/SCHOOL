# Phase 22 Examination Testing Documentation

## Suites & Coverage
- **Unit & Engine Suite (`packages/examinations/tests/examinations.test.ts`)**: Weighted percentage normalization, hundredths rounding, GPA credit weighting, grading scale validation, backtracking schedule solver, seating interleaving, and 10 report card presets.
- **Phase 22 Integration & Security Suites (`packages/website-builder/vitest.phase22.config.ts`)**:
  - `tests/phase22/exams-scheduling-seating.test.ts`: Terms, types, exam wizard config, holiday/room conflicts, approved-leave invigilator block, seating PDF, admit cards + QR.
  - `tests/phase22/marks-grading-calculations.test.ts`: Assigned teacher gate, bounds checks, null vs 0 distinction, submission locking, CSV leading-zero safety, grace bounds, correction separation of duties.
  - `tests/phase22/results-reportcards-security-ui.test.tsx`: Publication approval gate, scheduled/cancelled release, 10 report card templates + PDF, student/guardian/cross-school isolation, non-auto-promotion, 3-school demo, React SSR & `/dev/examinations` prod guard.
- **PostgreSQL RLS Test (`packages/database/src/examinations-isolation.test.ts`)**: Live DB isolation when `TENANT_TEST_DATABASE_URL` is configured.
