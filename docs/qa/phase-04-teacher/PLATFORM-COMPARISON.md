# Teacher Portal platform comparison

The website and installable PWA share the same Teacher route tree. The table uses the configured web navigation as the feature baseline; Android entries are mapped by route names where possible and must not be read as proof of runtime parity. A no-match filename is not proof that the feature is absent from a shared mobile hub.

- Role templates: TEACHER (89 distinct permission keys), CLASS_TEACHER (46). Role-eligible ERP module counts are in FEATURE-INVENTORY.md; actual subscription, branch, session and assignment scope can further restrict access.
- Website dedicated Teacher page files: 18.
- Android dedicated Teacher screen files: 27.
- Website and PWA runtime parity: not verified in an authenticated browser.
- PWA install, offline/update behavior and push: not verified.
- Android emulator/device runtime: not verified.

| Module | Feature | Website | PWA | Android | Expected support | Issue / evidence | Fix | Retest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/teacher` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/index.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | My Classes | `/portal/teacher/classes` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/classes.tsx`, `apps/mobile/app/(teacher)/classes/[id].tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | My Timetable | `/portal/teacher/schedule` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/schedule.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | Student Attendance | `/portal/teacher/attendance` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/attendance-history.tsx`, `apps/mobile/app/(teacher)/attendance.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | My Students | `/portal/teacher/students` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/students.tsx`, `apps/mobile/app/(teacher)/students/[id].tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | My Tasks | `/portal/teacher/tasks` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/tasks.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Workspace | Calendar | `/portal/calendar` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Teaching & Learning | Homework & Review | `/portal/teacher/homework` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/homework-create.tsx`, `apps/mobile/app/(teacher)/homework.tsx`, `apps/mobile/app/(teacher)/homework/[id].tsx`, `apps/mobile/app/(teacher)/submission-review.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Teaching & Learning | Lesson Plans | `/portal/teacher/lesson-plans` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/lesson-plans.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Teaching & Learning | Subjects & Syllabus | `/portal/lms/syllabus` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/syllabus.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Teaching & Learning | Study Materials | `/portal/lms/materials` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/materials.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Teaching & Learning | Quizzes & Tests | `/portal/lms/quizzes` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/quizzes.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Assessments | Examinations | `/portal/teacher/examinations` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/examinations.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Assessments | Marks Entry | `/portal/teacher/marks` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/marks.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Assessments | Student Performance | `/portal/teacher/analytics` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/analytics.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Communication | Class Teacher | `/portal/teacher/class-teacher` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/class-teacher.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Communication | Messages | `/portal/teacher/messages` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/conversations/[id].tsx`, `apps/mobile/app/(teacher)/messages.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Communication | Announcements | `/portal/teacher/announcements` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/announcements.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Communication | Parent Meetings | `/portal/teacher/meetings` source present | Same web route/source; install/runtime pending | Native route source: `apps/mobile/app/(teacher)/meetings.tsx` | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Communication | Notifications | `/portal/account/notifications` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | Employee Hub | `/portal/employee` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | My Attendance | `/portal/employee/attendance` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | Leave Requests | `/portal/employee/leave` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | Payslips | `/portal/employee/payslips` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | HR Documents | `/portal/employee/documents` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Employee Services | My Assets | `/portal/employee/assets` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Personal | My Profile | `/portal/employee/profile` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Personal | Settings | `/portal/account/preferences` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |
| Personal | Help & Support | `/portal/support` source present | Same web route/source; install/runtime pending | No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |

## Native route inventory

- `apps/mobile/app/(teacher)/analytics.tsx`
- `apps/mobile/app/(teacher)/announcements.tsx`
- `apps/mobile/app/(teacher)/attendance-history.tsx`
- `apps/mobile/app/(teacher)/attendance.tsx`
- `apps/mobile/app/(teacher)/class-teacher.tsx`
- `apps/mobile/app/(teacher)/classes.tsx`
- `apps/mobile/app/(teacher)/classes/[id].tsx`
- `apps/mobile/app/(teacher)/conversations/[id].tsx`
- `apps/mobile/app/(teacher)/examinations.tsx`
- `apps/mobile/app/(teacher)/homework-create.tsx`
- `apps/mobile/app/(teacher)/homework.tsx`
- `apps/mobile/app/(teacher)/homework/[id].tsx`
- `apps/mobile/app/(teacher)/index.tsx`
- `apps/mobile/app/(teacher)/lesson-plans.tsx`
- `apps/mobile/app/(teacher)/marks.tsx`
- `apps/mobile/app/(teacher)/materials.tsx`
- `apps/mobile/app/(teacher)/meetings.tsx`
- `apps/mobile/app/(teacher)/messages.tsx`
- `apps/mobile/app/(teacher)/more.tsx`
- `apps/mobile/app/(teacher)/quizzes.tsx`
- `apps/mobile/app/(teacher)/schedule.tsx`
- `apps/mobile/app/(teacher)/search.tsx`
- `apps/mobile/app/(teacher)/students.tsx`
- `apps/mobile/app/(teacher)/students/[id].tsx`
- `apps/mobile/app/(teacher)/submission-review.tsx`
- `apps/mobile/app/(teacher)/syllabus.tsx`
- `apps/mobile/app/(teacher)/tasks.tsx`
