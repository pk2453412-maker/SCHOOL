# Teacher Mobile Feature Inventory — Phase 5

Scope: `apps/mobile/app/(teacher)` and shared employee services. The mobile workspace role is `TEACHER`; `CLASS_TEACHER` is a school capability key mapped to the same Teacher workspace.

| Feature | Current implementation | Status | Evidence / gap |
| --- | --- | --- | --- |
| Authentication/session | Shared school login, role resolution, restoration, expiry and logout | PARTIALLY_TESTED | Shared auth/RBAC tests pass; no isolated Teacher credentials were verified. |
| Home | Today's periods, assigned classes, attendance drafts, pending submission reviews, and quick actions | PARTIALLY_TESTED | Dashboard endpoint is wired; no live schedule was queried. |
| Classes | Assigned class/subject list; links into attendance and homework creation | PARTIALLY_TESTED | Data is sourced from the Teacher dashboard contract. No class roster/profile route is exposed here. |
| Attendance | Assigned class register, status entry, draft save, offline draft queue, explicit submit | PARTIALLY_TESTED | Regression tests prove failed/offline draft persistence cannot proceed to submit. Server persistence remains unverified. |
| Homework | Assignment list, draft publication, creation, submission review, grading | PARTIALLY_TESTED | Existing list/create/publish/review/grade endpoints are wired; no linked Student submission workflow was run. |
| Marks | Assigned examinations, marks workspace, draft save and submit for review | PARTIALLY_TESTED | API calls are wired; no live exam/marks record or approval transition was exercised. |
| Lesson plans | List plans and mark completion through review endpoint | PARTIALLY_TESTED | Creation, resource attachments, approval feedback and syllabus progress are not exposed by this screen. |
| PTM meetings | Teacher-side meeting list and status update | PARTIALLY_TESTED | API is wired; no Parent/Teacher meeting journey was exercised. |
| More and personal services | Links to shared settings and Employee workspace | PARTIALLY_TESTED | Payslips, leave, profile, personal attendance and documents are provided through shared Employee screens where authorized. |
| Task center | Tasks tab is the homework list and review queue | PARTIALLY_TESTED | Attendance, marks, lesson plans and meetings are linked from Home, but there is no single combined due-task inbox. |

The Teacher workspace has five bottom tabs: Home, Classes, Attendance, Tasks, More. Weekly schedule, substitute assignments, teacher directory/student profiles, learning-material authoring, quizzes, announcements and a complete class-teacher workspace are not established by the current mobile routes.
