# Mobile Synchronization & Cross-Platform Report (Phase 3)

## Shared Backend Architecture
Both the Student Web Portal (`/portal/student/*`) and the existing React Native / Expo Student workspace (`apps/mobile/app/(student)/*` — 27 routes) consume the **exact same PostgreSQL-backed APIs and services**:
- `GET /api/v1/school/self-service/student/*` (profile, timetable, academics, lessons, homework, quizzes, attendance, examinations, results, documents, report-cards, id-card, certificates, fees, notices, library reserve/renew)
- `POST /api/v1/mobile/student/homework/[assignmentId]/upload` (shared homework file upload — web UI updated to exact server MIME contract: JPEG, PNG, WebP, PDF up to 20 MB)
- `GET /api/v1/mobile/student/campus` (shared Library loans/catalog/reservations, Transport route/stops/trips, Hostel room/bed/leave requests)

## Automated Verification
- `pnpm --filter @arclivo/mobile test`: **22/22 test files passed — 95/95 tests passed** (including `mobile-student-workflows.test.ts`, `mobile-student-security.test.ts`, `mobile-rbac-navigation-cache.test.ts`, `mobile-security-isolation.test.ts`, `mobile-white-label-lock.test.ts`, `mobile-offline-sync.test.ts`, `mobile-design-system-a11y.test.tsx`, `mobile-three-schools-journeys.test.ts`, `school-discovery.test.ts`).

## Verification Environment Distinction
- **Unit & component tests**: PASS (Vitest).
- **Web Chromium responsive/visual check**: PASS (Playwright / headless Google Chrome, Phase 1).
- **Physical Android APK / Physical iPhone PWA**: **NOT VERIFIED** (requires physical devices and native build signing environment).
