# 05 — Mobile ↔ Web Synchronization & Connected ERP Workflows

## Authoritative Synchronization Architecture
- Web Portal (`apps/web`), Android App (`apps/mobile`), and iPhone PWA share the exact same backend endpoints and PostgreSQL database.
- Verified live via `scripts/qa/teacher-connected-erp.mjs` (`SYNC_PARITY` check): Web cookie session and Android bearer token return identical `todayDate`, `isClassTeacher`, `pendingAttendanceDrafts`, `pendingHomeworkReviews`, `pendingMarksCount`, `meetingRequestsCount`, and `assignedClasses` count.
- **Actual Sync Behavior**: Query-on-load + manual Refresh button on Web (`TeacherDashboardView.tsx`), React Query cache + pull-to-refresh on Android. No fake real-time indicator is displayed.

## Connected ERP Role Matrix (Verified Live against `arclivo_qa`)
- **Teacher → Student**: Shared `assignments`, `submissions`, `attendance/students`, `marks`. Both Teacher & Student dashboards verified `200`.
- **Teacher → Parent**: Shared `announcements`, `messages`, `parent_teacher_meetings`. Parent dashboard verified `200`; Teacher blocked from Parent dashboard (`403`) when lacking guardian links.
- **Teacher → School Admin**: Admin dashboard verified `200`; Teacher blocked from Admin dashboard (`403`) and School Billing API (`403`).
- **Teacher → Principal**: Principal dashboard verified `200`; Teacher blocked from Principal dashboard (`403`).
- **Teacher → HR**: HR dashboard & `/api/v1/school/leave/applications` verified `200`; Teacher personal leave endpoint verified `200`.
- **Website → Android / Android → Website**: Verified via shared authoritative payload parity (`PASS`) and existing `Mobile QA homework 2CC7489B` visible directly in the Web UI screenshot `desktop-homework.png`!
