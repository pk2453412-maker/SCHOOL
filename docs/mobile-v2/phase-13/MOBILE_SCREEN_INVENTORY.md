# Phase 13 Examination Controller Mobile Screen Inventory

Five primary bottom navigation tabs configured under `TARGET_12_ROLE_REGISTRY.EXAMINATION_CONTROLLER`:
1. **Home** — `/(roles)/exams` (`ExamHomeScreen`)
2. **Exams** — `/(roles)/exams-list` (`ExamPlanningScreen`)
3. **Marks** — `/(roles)/exams-marks` (`ExamMarksModuleScreen`)
4. **Results** — `/(roles)/exams-results` (`ExamResultsModuleScreen`)
5. **More** — `/(roles)/exams-more` (`ExamMoreAndAccountScreen`)

## Complete Route Inventory (28 Routes)
- `/(roles)/exams` — Home control desk, readiness indicators, alerts & offline panel
- `/(roles)/exams-list` — Examinations directory & quick module switcher
- `/(roles)/exams-create` — 5-step guided examination creation wizard
- `/(roles)/exams-calendar` — Date-grouped examination calendar
- `/(roles)/exams-timetable` — Auto-draft timetable generator & version publisher
- `/(roles)/exams-registration` — Eligibility & exam roll number preview/allocation (preserves admission numbers)
- `/(roles)/exams-halls` — Room management, capacity shortage warnings & interactive `ExamSeatingGrid` + accessible list toggle
- `/(roles)/exams-invigilators` — Duty roster & leave/slot conflict-checked replacement
- `/(roles)/exams-attendance` — Admit Card QR scanner (`ExamScanner`, 8 states + offline manual review) & confidential incidents
- `/(roles)/exams-question-bank` — Question creation (EN/HI/math) & question bank manager
- `/(roles)/exams-papers` — Set A/B/C/D paper builder, OR internal choice marks validator, blueprint comparator & confidential approval workflow
- `/(roles)/exams-marks` — Fast mobile student-by-student marks entry + offline draft queueing
- `/(roles)/exams-marks-import` — CSV import preview & confirmed write
- `/(roles)/exams-verification` — Marks inbox (verify, lock, return) & bounded grace moderation
- `/(roles)/exams-results` — Result calculation, publication readiness blocker, multi-level approval, scheduled/immediate publish & rechecking
- `/(roles)/exams-grading` — Configured school grading scales & boundaries
- `/(roles)/exams-report-cards` — Report card templates & bulk generation
- `/(roles)/exams-analytics` — Pass rate, sample sizes & distribution bars (verified data only)
- `/(roles)/exams-more` — Grouped secondary operations directory
- `/(roles)/exams-admit-cards` — Bulk admit card generation & verification status
- `/(roles)/exams-answer-sheets` — Answer booklet bundle tracking & evaluator assignment
- `/(roles)/exams-supplementary` — Supplementary exams & policy tracking
- `/(roles)/exams-promotions` — Advisory promotion recommendations (requires explicit confirmation)
- `/(roles)/exams-notices` — Examination notices & controller task tracking
- `/(roles)/exams-reports` — CSV tabulation export & formula-injection safe formatting
- `/(roles)/exams-notifications` — Examination notification & alert feed
- `/(roles)/exams-workspace` — Separated HR employee self-service (`MyWorkspaceHubContent`)
- `/(roles)/exams-settings` — Appearance theme (White / Dark Slate / System) & EN/HI language switcher
