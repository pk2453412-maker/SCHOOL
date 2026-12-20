# Student Route Inventory

| Route | View Component | Status |
| --- | --- | --- |
| `/portal` & `/portal/dashboard` | Redirects student-only actors to `/portal/student` | Verified |
| `/portal/student` | `StudentDashboardView` | Redesigned |
| `/portal/student/calendar` | `StudentCalendarView` | New |
| `/portal/student/timetable` | `StudentTimetableView` | Redesigned |
| `/portal/student/subjects` | `StudentSubjectsView` | New |
| `/portal/student/homework` | `StudentHomeworkView` | Redesigned |
| `/portal/student/learning` | `StudentLearningView` | Redesigned |
| `/portal/student/examinations` | `StudentExaminationsView` | New |
| `/portal/student/quizzes` | `StudentQuizzesPanel` (styled wrapper) | Refined |
| `/portal/student/results` | `StudentResultsView` | Redesigned |
| `/portal/student/attendance` | `StudentAttendanceView` | Redesigned |
| `/portal/student/fees` | `StudentFeesView` | New (policy-gated) |
| `/portal/student/library` | `StudentCampusServiceView (library)` | New (conditional) |
| `/portal/student/transport` | `StudentCampusServiceView (transport)` | New (conditional) |
| `/portal/student/hostel` | `StudentCampusServiceView (hostel)` | New (conditional) |
| `/portal/student/documents` | `StudentDocumentsView` | Redesigned |
| `/portal/student/profile` | `StudentProfileView` | Redesigned |
| `/portal/student/settings` | `StudentSettingsView` | New |
| `/portal/student/help` | `StudentHelpView` | New |
| `/portal/account/notifications` | Existing inbox inside `StudentPortalShell` | Preserved & reskinned |
| `/portal/account/requests` | Existing `ServiceRequestsPanel` inside `StudentPortalShell` | Preserved & reskinned |
| `/portal/account/preferences/notifications` | Existing prefs inside `StudentPortalShell` | Preserved & reskinned |
| `/portal/account/security` | Existing security panel inside `StudentPortalShell` | Preserved & reskinned |
| `/dev/student-portal` | Dev-only visual preview (`NODE_ENV !== "production"`) | QA harness only |
