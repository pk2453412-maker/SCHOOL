# Student Feature Inventory — Phase 4

**School:** Sunrise Public School (SPS-DEMO-001)
**Status:** Implemented and verified
**Workspace:** `(student)` — 5-tab bottom navigation

## Bottom Navigation (5 tabs)

| Tab | Route | Icon | Description |
|-----|-------|------|-------------|
| Home | `/(student)` | Home | Daily dashboard, next class, pending homework, timetable preview, announcements |
| Classes | `/(student)/learning` | BookOpen | Today's classes, subjects, LMS courses, study materials |
| Tasks | `/(student)/homework` | CheckSquare | Homework assignments, personal planner, filters by status/subject |
| Results | `/(student)/results` | BarChart3 | Published results, report cards, attendance shortcut, certificates |
| Profile | `/(student)/profile` | User | Profile & services, language, appearance, sign out |

## Home Dashboard

- Context-aware schedule state banner (HOLIDAY, WEEKEND, EXAM_PERIOD, BEFORE_SCHOOL, IN_SCHOOL, AFTER_SCHOOL, NO_CLASSES)
- Next class / exam card with subject, teacher, time, room
- Daily summary: today's classes count, pending homework, attendance %, upcoming examinations
- Today's schedule agenda list (first 4 periods)
- Important tasks (pending homework, overdue flags)
- Recent updates / announcements
- Quick shortcuts: Subjects, Online Quizzes, Digital ID Card, Document Center

## Classes Workspace (`/learning`)

- Today's schedule via TimetableAgendaList
- Weekly timetable link
- Subject list with completion progress (lessons completed/total)
- LMS Classrooms & Courses with progress bars
- Recent study materials (first 12)
- Online Quizzes link
- Teachers directory link

## Subject Detail (`/subjects/[id]`)

Tabs: Overview, Materials, Homework, Progress

- Overview: metrics (lessons, completed lessons, materials, pending homework), teachers, syllabus description, courses
- Materials: subject-specific materials list with file type icons
- Homework: subject-specific assignments with status pills
- Progress: lesson completion %, teacher-reported syllabus progress, chapter list

## LMS & Study Materials (`/materials`)

- Search input
- Subject filter chips
- Material type filter chips (PDF, Image, Video, External Link, Lesson, Note, Chapter, Presentation, Quiz)
- List rows with file-type icons, file size, publication date
- Document viewer navigation for PDFs/images
- External link opening for approved resources

## Lesson Detail (`/lessons/[id]`)

- Lesson title, subject, chapter
- Content blocks renderer (heading, paragraph, callout, key point, video, external link)
- Attachments/resources list
- Mark as completed action
- Previous/next lesson navigation
- No autoplay

## Homework (`/homework`)

Filters: All, Due today, Upcoming, Overdue, Submitted, Reviewed, Returned for correction
Subject filters
- Personal Planner tab (separate from school tasks)
- Upcoming examinations section
- List rows with due date, score if graded

## Homework Detail (`/homework/[id]`)

- Assignment metadata: type, status, assigned date, due date, max marks
- Instructions
- Teacher-attached files with document viewer links
- Published marks & teacher feedback
- Submission form: written response, reference URL, file attachments
- Attachment preview with remove option
- Save Draft / Submit / Resubmit actions
- Submission locked state when not editable
- Local draft persistence with AsyncStorage
- Idempotency keys for submission

## Attendance (`/attendance`)

- Academic session selector (includes archived sessions)
- Overall attendance % with tone (success/warning/primary)
- Today's status
- Breakdown: Present, Absent, Leave, Late, Not Marked
- Monthly attendance calendar with status codes (P, A, LT, L, HD, H, W)
- Day detail with status, holiday title, late minutes, remarks
- Attendance correction request bottom sheet
- Correction requests history
- Leave requests section (gated by canStudentApplyLeave / canApplyStudentLeave)

## Examinations (`/examinations`)

Buckets: All, Upcoming, Active, Completed
- Examination list with dates, admit card info, quick action buttons
- Examination timetable (chronological subject slots)
- Quick link to published results

## Examination Detail (`/examinations/[id]`)

- Date range, eligibility status, seat/hall info, instructions
- Admit card PDF open
- View published results link
- Examination timetable (subject slots with date, time, duration, room)
- Preparation section: syllabuses, materials, practice quizzes

## Results (`/results`)

- Academic session selector (historical sessions)
- Performance trend chart (examination percentages over time)
- Report cards list with PDF download
- Published results with subject-wise breakdown, grades, progress bars, teacher remarks
- Document Center shortcut

## Digital ID Card (`/id-card`)

- Front view: school name, logo, student photo, name, class/section, admission/roll number, session, ID card number, validity
- Back view: QR verification matrix (reference code only, no PII), footer text
- Full-screen modal view
- Official PDF download
- Preserves official light appearance in dark mode

## Certificates (`/certificates`)

- Issued certificates list with type, number, date, signatory
- Certificate request bottom sheet (Bonafide, Character, Achievement, Participation, Transfer)
- Request history with status
- PDF download for issued certificates

## Document Center (`/documents`)

- Search and filters (All, Official, Academic, Learning)
- Identity card, academic records (report cards, admit cards), certificates & school documents, fee receipts, learning documents
- Unified document viewer navigation

## Fees (`/fees`)

- Policy-gated read-only access
- Outstanding amount, installments with due dates, paid/balance
- Issued receipts
- No payment actions (parent responsibility, Phase 5)

## Campus Services (`/campus`)

Tabs: Library, Transport, Hostel (if enrolled), Events
- Library: borrowed books with renewal, catalog search with reserve, reservations queue
- Transport: route, vehicle, pickup/drop stops and times, recent trips
- Hostel: room & bed, leave requests
- Events: school events from notices feed

## Notices (`/notices`)

Filters: All, Academic, Exams, Events, Transport
- Notice list with category, published date, read/action required status
- Acknowledge action for announcements requiring acknowledgment
- Event list

## Teachers (`/teachers`)

- Teacher list: name, subjects, class teacher indicator
- Official email where authorized
- Privacy notice about personal contact information
- Class discussions and academic support request shortcuts

## Search (`/search`)

Categories: All, Subjects, Lessons, Materials, Homework, Notices, Library, Documents
- Backend search via `/api/v1/school/search`
- Result navigation to appropriate screens

## Quizzes (`/quizzes`)

- Quiz list with status, duration, max marks, attempt info
- Quiz runner: question navigation, option selection, written responses, autosave, timer, submission confirmation
- Results view with marks and percentage (when published)

## Discussions (`/discussions`)

- Class discussion threads with messages
- Read-only message display

## Notifications (`/(shared)/notifications`)

- Shared notification inbox (used by all roles)

## Requests (`/(shared)/requests`)

- Shared request center (profile correction, attendance correction, leave, certificate, library, academic support, school support)

## Document Viewer (`/(shared)/document-viewer`)

- Shared PDF/document viewer with secure path parameters
- Sensitive document flagging

## Security (`/(shared)/security`)

- Shared security settings

## API Endpoints (Student)

30+ endpoints covered via `MOBILE_ENDPOINTS` in `@arclivo/api-client`:
- Profile, timetable, academics, lesson detail/progress, homework, homework submit/upload/attachment
- Quizzes (start, autosave, submit, result), attendance, attendance correction
- Examinations, admit card PDF, results, report cards, documents, document file
- ID card, ID card PDF, certificates PDF, photo, school logo
- Notices, notice acknowledge, fees, library reserve/renew, search, requests
- Calendar, discussions, notifications

## Permissions (Student)

Strict SELF scope: canViewOwnStudentProfile, canViewOwnTimetable, canViewOwnHomework, canSubmitOwnAssignments, canViewOwnLms, canViewOwnExaminations, canViewOwnResults, canViewOwnReportCards, canViewOwnFeesReadOnly, canApplyStudentLeave

Administrative screens (admin, principal, teacher, employee, parent, platform) are rejected for STUDENT role.

## Localization

English and Hindi coverage for all student UI terms (verified by test suite).

## Themes

Light, dark, system. Official ID card and PDF previews preserve issued appearance.

## Test Results

- `mobile-student-workflows.test.ts` — 8 tests (navigation, API endpoints, draft isolation, capability matrix, Hindi translation)
- `mobile-student-security.test.ts` — 5 tests (route authorization, fee policy gating, deep link validation, logout scrubbing)
- `mobile-rbac-navigation-cache.test.ts` — 3 tests (RBAC navigation + cache isolation)
- **Total: 16 tests, all passing**