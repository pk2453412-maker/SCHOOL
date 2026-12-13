# Teacher portal

Implemented routes: `/portal/teacher` and `/portal/teacher/classes`. Workspace discovery requires a recognized teacher role and an active teaching assignment in the selected academic session. Classrooms are returned from the existing LMS service and are limited by active teacher assignment branch, session, class, subject, and section.

The LMS remains the business service for classrooms, homework, assignments, submissions, quizzes, lesson plans, and assessment integration. Existing authoring/review APIs continue to require the teacher's active employee link and assigned teaching scope. The Phase 28 portal currently exposes the assigned classroom list only; attendance register submission, homework creation/review, lesson planning, marks entry, class teacher dashboard, parent meetings, and personal employment access are not yet dedicated teacher portal screens.

No student list is added to the classroom card response. Live teacher-assignment boundary tests against PostgreSQL are still required.
