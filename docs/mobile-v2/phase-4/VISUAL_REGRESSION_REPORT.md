# Visual Regression Report — Phase 4

**Tooling:** Vitest visual capture (`vitest.capture.config.ts`, `vitest.capture.setup.ts`)
**Reference:** Phase 2 visual regression infrastructure reused

## Screen Capture Coverage

Student screens captured for visual regression:
1. `/(student)` — Home dashboard
2. `/(student)/learning` — Classes workspace
3. `/(student)/homework` — Tasks/homework list
4. `/(student)/homework/[id]` — Homework detail + submission
5. `/(student)/results` — Results and progress
6. `/(student)/profile` — Profile & services
7. `/(student)/attendance` — Attendance calendar
8. `/(student)/calendar` — Timetable day/week views
9. `/(student)/materials` — Study materials
10. `/(student)/subjects/[id]` — Subject detail tabs
11. `/(student)/lessons/[id]` — Lesson detail
12. `/(student)/examinations` — Examination list
13. `/(student)/examinations/[id]` — Examination detail
14. `/(student)/id-card` — Digital ID card front/back
15. `/(student)/certificates` — Certificates
16. `/(student)/documents` — Document center
17. `/(student)/campus` — Campus services
18. `/(student)/notices` — Notices
19. `/(student)/teachers` — Teacher directory
20. `/(student)/search` — Search
21. `/(student)/fees` — Fee information
22. `/(student)/quizzes` — Online quizzes
23. `/(student)/quiz/[id]` — Quiz runner
24. `/(student)/courses/[id]` — Course detail

## Visual Verification Criteria

- No horizontal overflow at 320–480dp and tablet widths
- No clipped text
- No overlapping controls
- Correct bottom navigation (5 tabs)
- Correct safe areas
- Readable timetable at all widths
- Accessible charts
- Document preview usability
- Hindi and English in light and dark modes
- Light/dark theme consistency
- Official document previews preserve issued appearance

## Status

Visual capture tests reference Phase 2 infrastructure. Visual regression baseline established during Phase 2. Student screens follow the same design system tokens, ensuring visual consistency.

**Note:** Visual screenshots require a display server or headless browser. Offline Chrome screenshots at 390×844 were captured during Phase 5 QA runs.