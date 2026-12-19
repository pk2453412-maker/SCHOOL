# Student Dashboard Report — Phase 4

**Screen:** `/(student)` — StudentHomeScreen
**Status:** Implemented
**Data Source:** `useStudentDashboard()` → `GET /api/v1/mobile/dashboards/student`

## Layout Sections

### Header (ScreenHeader pattern="dashboard")
- Title: Student name
- Subtitle: School name + class/section
- Right actions: Search, Notifications (with unread badge), Profile avatar

### Context-Aware Schedule Banner
States driven by `scheduleState` from backend:
- HOLIDAY — "School closed today" + holiday name
- WEEKEND — "Weekend break" + "No classes scheduled"
- EXAM_PERIOD — "Examination period" + exam name; shows today's exam schedule
- BEFORE_SCHOOL — "Before school hours" + "Today's Schedule"
- IN_SCHOOL — "Classes in progress" + "Today's Schedule"
- AFTER_SCHOOL — "Classes finished for today" + "Today's Schedule"
- NO_CLASSES — "No classes scheduled" + "Calendar"

### Next Class / Exam Focus
- If EXAM_PERIOD with today's exams: subject, time, room, pressable to examinations
- If nextClass available: subject, teacher, time, room, "Current period" / "Up next" label, pressable to subject detail
- Otherwise: status label + detail

### Daily Summary (4 MetricTiles)
- Today's Classes — count of non-break slots → calendar
- Pending Homework — count → homework screen (warning tone if > 0, success if 0)
- Attendance — percentage or "—" → attendance screen (with today status hint)
- Examinations — count of upcoming → examinations screen

### Today's Schedule
- Chronological agenda list (first 4 slots) via `TimetableAgendaList`
- Shows time, subject, teacher, room, current period indicator, cancellation/substitution flags
- Falls back to "No classes scheduled" row linking to calendar

### Important Tasks
- Pending homework list (first 4) with due date and overdue indicator
- Empty state: "No pending homework" → "All caught up"

### Recent Updates
- Announcements (first 3) with category and published date
- Empty state: "No new notifications"

### Quick Shortcuts (4 ListRows)
- Subjects → `/(student)/learning`
- Online Quizzes → `/(student)/quizzes`
- Digital ID Card → `/(student)/id-card`
- Document Center → `/(student)/documents`

## State Handling

- Loading: `DashboardSkeleton`
- Error: `ErrorState` with concise message + Retry
- Offline: `NetworkStatusBanner` at top
- Refresh: Pull-to-refresh via `AppScreen` RefreshControl

## Context Adaptation

- Uses school timezone and academic calendar from backend
- Does not display fictional next class when none scheduled
- Holiday/weekend/exam-period states shown appropriately
- Examination period shows today's exam schedules instead of regular classes

## Verification

- Dashboard data comes from actual backend API
- No fabricated schedules, statistics, or deadlines
- All navigation targets are real, implemented screens
- Tested: 16 student tests pass including navigation structure verification