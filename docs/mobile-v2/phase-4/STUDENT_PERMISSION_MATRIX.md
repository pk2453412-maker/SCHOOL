# Student Permission Matrix — Phase 4

**Role:** STUDENT
**Workspace Family:** STUDENT
**Scope Level:** SELF
**Dashboard:** `/(student)`

## Authorized Modules (22)

home, classes, timetable, subjects, materials, tasks, homework, quizzes, attendance, examinations, results, report_cards, documents, id_card, certificates, campus, notices, teachers, search, profile, discussions (via shared), requests (via shared)

## Authorized Actions

| Action | Description | Enforced By |
|--------|-------------|-------------|
| view_timetable | View own timetable and schedule | Backend API + client guard |
| view_subjects_and_lms | View enrolled subjects and LMS content | Backend API + client guard |
| submit_homework | Submit assignment submissions | Backend API + client guard |
| save_assignment_draft | Save local/server assignment drafts | Backend API + client guard |
| attempt_quiz | Attempt online quizzes | Backend API + client guard |
| participate_class_discussion | Participate in class discussions | Backend API + client guard |
| view_own_attendance | View own attendance records | Backend API + client guard |
| request_attendance_correction | Request attendance correction | Backend API + client guard |
| view_examinations_and_admit_card | View examination schedules and admit cards | Backend API + client guard |
| view_published_results | View published examination results | Backend API + client guard |
| view_report_cards | View report cards | Backend API + client guard |
| view_digital_id_card | View digital ID card | Backend API + client guard |
| view_certificates_and_documents | View certificates and documents | Backend API + client guard |
| reserve_or_renew_library | Reserve/renew library books | Backend API + client guard |
| submit_service_or_profile_request | Submit service requests | Backend API + client guard |

## Evaluated Capability Flags (STUDENT)

| Flag | Default | Condition |
|------|---------|-----------|
| canViewOwnStudentProfile | true | hasLinkedStudentRecord |
| canViewOwnTimetable | true | hasLinkedStudentRecord + timetable.view perm |
| canViewOwnHomework | true | hasLinkedStudentRecord + homework feature + homework.view/school.lms.view |
| canSubmitOwnAssignments | true | hasLinkedStudentRecord + homework feature + submit perm |
| canAttemptOwnQuizzes | depends | school.lms.quizzes.attempt perm |
| canParticipateOwnDiscussions | depends | school.lms.discussions.participate perm |
| canViewOwnLms | true | school.lms.view or study_materials.view |
| canViewOwnExaminations | depends | examinations feature + school.exams.view/results.view |
| canViewOwnResults | depends | results.view perm |
| canViewOwnReportCards | depends | report_cards.view or results.view |
| canViewOwnFeesReadOnly | depends | fees feature + fees.view/school.fees.view |
| canApplyStudentLeave | depends | leave.apply perm |

## Denied Capabilities (STUDENT)

| Capability | Reason |
|------------|--------|
| canViewStudents | Students cannot view other student records |
| canCreateStudents | Not applicable to student role |
| canEditStudents | Not applicable to student role |
| canViewEmployees | No employee/HR access |
| canViewPayroll | No payroll access |
| canViewFinanceDashboard | No finance dashboard |
| canCollectFees | No payment collection |
| canManageNotices | Cannot publish notices |
| canViewAdminApprovals | No admin approval access |
| canMarkAttendance | Cannot mark attendance |
| canViewTeacherAnalytics | No teacher analytics |

## Record-Level Enforcement

- School isolation: All API requests scoped to authenticated schoolId
- Branch isolation: Scoped to assigned branch where applicable
- Student record ownership: Only own student identity accessible
- Published content restrictions: Unpublished marks/results/LMS drafts denied
- Document ownership: Only own documents accessible
- Assignment submission ownership: Only own submissions modifiable
- Communication boundaries: Teacher communication via moderated channels only
- No student-to-student messaging
- No personal contact information exposure

## Route Authorization Tests

All non-student route groups rejected for STUDENT sessions:
- `/(admin)`, `/(admin)/people`, `/(admin)/approvals`, `/(admin)/reports` — REJECTED
- `/(principal)` and sub-routes — REJECTED
- `/(leadership)` sub-routes — REJECTED
- `/(teacher)` — REJECTED
- `/(employee)` — REJECTED
- `/(parent)` — REJECTED
- `/(platform)/overview` — REJECTED

Fee route gated: requires explicit `fees.view` permission AND `fees` feature flag.

Deep link validation: rejects external hosts and credential-smuggling query params.