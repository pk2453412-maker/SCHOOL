# Phase 20 — Practical Session & Practical Examination Tests

**Discovery Findings:**
1. **Ad-hoc Teacher Lab Preparation Requests & Lab-Specific Student Attendance:** Not modeled in `packages/database/prisma/schema.prisma` (`NOT APPLICABLE` — classroom/daily attendance and teacher marks are separate workflows).
2. **Practical Subjects & Examination Practical Components:**
   - `Subject.hasPractical` (`apps/web/src/features/academics/components/AcademicStructureManagers.tsx`, `apps/mobile/app/(leadership)/academics/subjects.tsx`) designates practical/lab subjects (`Lab/Practical` badge).
   - `THEORY_PRACTICAL` & `PRACTICAL` components (`ExaminationComponent.kind = "PRACTICAL"`, `ExaminationRoom`, `exams-setup-schedule.service.ts`) are audited under Examination Controller workflows (`tests/phase22/`).
   - Regular timetabled practical periods requiring `SCIENCE_LAB` / `COMPUTER_LAB` are enforced against room types and overlaps via `validateTimetableVersion` + our Phase 20 `enrichEntriesWithRequirements()` fix (`tests/qa/phase20-lab-assistant-backend.test.ts`: PASS).

**Status:** Timetabled Lab conflict & subject practical designation checks **PASS**; standalone experiment preparation & lab attendance registers **NOT APPLICABLE**; live DB schedule run **BLOCKED**.
