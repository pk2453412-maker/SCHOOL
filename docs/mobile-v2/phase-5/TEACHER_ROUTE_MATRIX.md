# Teacher Route Matrix — Phase 5

There are 10 Teacher route files, excluding the layout. `PARTIALLY_TESTED` means source/API and local unit behavior were reviewed, but no isolated Teacher backend account was available.

| Route | Navigation | Main behavior / API | Status |
| --- | --- | --- | --- |
| `/(teacher)` | Home tab | Teacher dashboard, schedule, quick actions | PARTIALLY_TESTED |
| `/(teacher)/classes` | Classes tab | Assigned class/subject list | PARTIALLY_TESTED |
| `/(teacher)/attendance` | Attendance tab | Register, save draft, offline queue, submit | PARTIALLY_TESTED |
| `/(teacher)/homework` | Tasks tab | Assignment list and publish action | PARTIALLY_TESTED |
| `/(teacher)/homework-create` | Hidden stack route | Assignment creation and optional publication | PARTIALLY_TESTED |
| `/(teacher)/submission-review` | Hidden stack route | Student submissions and grading | PARTIALLY_TESTED |
| `/(teacher)/marks` | Hidden stack route | Examination marks draft and review submission | PARTIALLY_TESTED |
| `/(teacher)/lesson-plans` | Hidden stack route | Plan listing and completion update | PARTIALLY_TESTED |
| `/(teacher)/meetings` | Hidden stack route | Teacher-side meeting list/status updates | PARTIALLY_TESTED |
| `/(teacher)/more` | More tab | Shared settings and personal-service links | PARTIALLY_TESTED |
No route is marked PASS from rendering alone. The attendance submit gate has local regression coverage; the server-side save/submit transaction remains unverified.
