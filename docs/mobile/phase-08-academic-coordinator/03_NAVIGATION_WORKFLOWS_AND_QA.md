# 03 — Academic Coordinator Navigation, Workflows & QA Status (Phase 08)

## Navigation (5 Bottom Tabs, EN + HI)
| Route Name | English | Hindi | Visibility |
| --- | --- | --- | --- |
| `index` | Home | होम | Always |
| `academics` | Academics | शिक्षण | When `canViewAcademics || canViewHomeworkPlans` |
| `schedule` | Schedule | समय-सारणी | When `canViewTimetable || canViewCalendar` |
| `progress` | Progress | प्रगति | When `canViewAcademics || canViewHomeworkPlans` |
| `more` | More | अधिक | Always |
| `lesson-plans`, `syllabus`, `timetables`, `lms-resources`, `question-bank`, `reports` | Hidden routes | — | `href: null`, individually guarded in `route-policy.ts` |

## Route Guard Isolation
- `/(academic-coordinator)` allows `ACADEMIC_COORDINATOR` (and supervisor roles `PRINCIPAL`, `VICE_PRINCIPAL`, `SCHOOL_OWNER`, `SCHOOL_ADMIN`), blocking `TEACHER`, `STUDENT`, `PARENT`, `EMPLOYEE`.
- Pure `ACADEMIC_COORDINATOR` is explicitly **blocked** from `/(principal)`, `/(vice-principal)`, `/(admin)`, `/(owner)`, `/(accountant)`, `/(platform)`, and `/(roles)/exams` (unless holding `examinations.view`).
- `/(roles)/academic-coordinator` redirects cleanly to `/(academic-coordinator)`.
- `AppState` foreground resume triggers `invalidateCoordinator(queryClient)`.

## 30 Connected ERP Workflows
- **Status:** **All 30 live PostgreSQL end-to-end workflows are `BLOCKED`** because local Docker Desktop engine (`dockerDesktopLinuxEngine`) is offline (`DOCKER_EXIT=1`).
- Key client-side workflows verified in automated Vitest + jsdom (`tests/phase08-academic-coordinator.test.tsx`): route guard isolation, 5 EN/HI tabs, dashboard `/dashboards/academic-coordinator` + non-zero API error state, Lesson Plan feedback validation + `REQUEST_CHANGES` / `APPROVE`, weighted syllabus + chapter `learningOutcome`, Timetable Master hard-conflict publish block + `PUBLISH` confirmation, LMS submission grading, Question Bank answer-key gating + Quiz publish, 403-free Reports Center, and conditional Employee `My Workspace` / Hindi + Dark theme rendering.

## Visual, Responsive & Performance Status
- **Visual screenshots (`320–1024px`, dark/light, Hindi/English, emulator, physical Android, iPhone Safari PWA):** **NOT CAPTURED** (live backend offline).
- **Zero-fabrication policy respected:** Remedial Classes absence, LO matrix scope, and Calendar `PATCH`/`DELETE` limits documented rather than stubbed.
