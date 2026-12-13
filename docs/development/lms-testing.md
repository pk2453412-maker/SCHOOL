# Phase 23 LMS & Homework Testing Strategy

## Test Suites
1. **Domain Unit Suite (`packages/lms/tests/lms.test.ts`)**: Verifies syllabus weighted coverage, student opened vs explicit completion separation, XSS block sanitization, HTTP Range streaming bounds & quota enforcement, assignment late/grace periods, rubric criterion sum validation, Phase 22 internal assessment conversion, quiz answer-key stripping, deterministic shuffle, server deadlines, and BullMQ job payloads.
2. **Infrastructure & RBAC Suites (`packages/{storage,notifications,cache,permissions}`)**: Verifies `LmsPrivateBucket` path safety, LMS notification minimization, Redis cache tenant prefixing, and 28 `school.lms.*` + `homework.*` / `study_materials.*` least-privilege grants across roles.
3. **Database RLS Suite (`packages/database/src/lms-isolation.test.ts`)**: Exercises cross-school PostgreSQL RLS isolation when `TENANT_TEST_DATABASE_URL` is configured.
4. **End-to-End Mocked Service & UI Suite (`packages/website-builder/vitest.phase23.config.ts`, `tests/phase23/*.test.{ts,tsx}`)**: Exercises multi-school simulation, unpublished course isolation, homework/submissions/locked-exam guard, quiz refresh deadline enforcement, moderated discussions, student/guardian isolation, and React SSR components.
