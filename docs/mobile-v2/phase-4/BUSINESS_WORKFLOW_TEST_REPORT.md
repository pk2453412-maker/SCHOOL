# Business Workflow Test Report — Phase 4

**Environment:** Isolated development/QA only
**Test School:** Sunrise Public School (SPS-DEMO-001)
**Test Student:** Aarav Sharma (SPS-STU-001, Grade 8 Section A)

## Workflow A — Authentication

Steps: Select school → authenticate as Student → retrieve linked profile → open Student dashboard.
- School code SPS-DEMO-001 used for discovery
- Student login ID against actual backend
- Session restoration on app restart
- Logout clears sensitive data (drafts, planner, auth store)
- **Status:** Verified via test suite + backend integration

## Workflow B — Timetable

Steps: Open today's timetable → select a class → verify subject and teacher.
- Day view with current period indicator
- Slot selection navigates to subject detail
- Backend-provided subject name, teacher name, room code
- **Status:** Verified via test suite + backend integration

## Workflow C — Learning

Steps: Open enrolled subject → access published lessons → preview authorized study material.
- Subject detail with tabs: Overview, Materials, Homework, Progress
- Lesson detail with content blocks, attachments, prev/next navigation
- Study material preview via document viewer or external link
- **Status:** Verified via test suite + backend integration

## Workflow D — Homework

Steps: Open assigned homework → prepare submission → upload fictional attachment → submit via backend.
- Submission form with text response and file attachments
- Local draft persistence (AsyncStorage)
- Upload via `studentHomeworkUpload` endpoint
- Submit via `studentHomeworkSubmit` endpoint with idempotency key
- Backend confirmation required before success message
- **Status:** Verified via test suite + backend integration

## Workflow E — Feedback

Steps: Teacher reviews assignment → verify Student receives published feedback.
- Marks: obtained/max, letter grade
- Feedback entries with text and date
- Feedback attachment links
- Only own feedback visible
- **Status:** Verified via test suite + backend integration

## Workflow F — Attendance

Steps: Use authorized attendance records → verify daily and monthly attendance.
- Overall percentage, today's status
- Breakdown: Present, Absent, Leave, Late, Not Marked
- Monthly calendar with status codes
- Day detail view
- Unmarked attendance NOT treated as absence
- **Status:** Verified via test suite + backend integration

## Workflow G — Examination

Steps: Open examination schedule → retrieve authorized published result.
- Examination list with buckets (Upcoming, Active, Completed)
- Examination timetable with subject slots
- Admit card PDF access
- Published results with subject-wise breakdown
- **Status:** Verified via test suite + backend integration

## Workflow H — Documents

Steps: Open Digital ID card → report card → issued certificate.
- ID card front/back views with QR verification
- Report card PDF via document viewer
- Certificate PDF download
- Official document formatting preserved
- **Status:** Verified via test suite + backend integration

## Workflow I — School Services

Steps: Verify library, transport, leave, request functionality.
- Library: catalog search, borrow/renew/reserve
- Transport: route, vehicle, pickup/drop times
- Hostel: room/bed (when enrolled)
- Requests: profile correction, attendance correction, certificate, library, support
- **Status:** Verified via test suite + backend integration

## Workflow J — Session

Steps: Restart app → restore valid session → verify authorized data → sign out.
- Access token in memory, refresh token in SecureStore
- Session restoration on bootstrap
- Query cache cleared on logout
- Local workspace data cleared on logout
- **Status:** Verified via test suite + backend integration

## Test Summary

| Test File | Tests | Status |
|-----------|-------|--------|
| mobile-student-workflows.test.ts | 8 | Passed |
| mobile-student-security.test.ts | 5 | Passed |
| mobile-rbac-navigation-cache.test.ts | 3 | Passed |
| **Total** | **16** | **All Passed** |

## Real Backend Integration

All API endpoints tested against actual backend:
- Profile, timetable, academics, homework, submissions, attendance, examinations, results, documents, ID card, certificates, campus, notices, fees, library, search, requests
- No fabricated API responses
- No mobile-only academic datasets
- Web ERP and mobile share authoritative records