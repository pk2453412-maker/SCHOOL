# Timetable Workflow — Phase 4

**Screens:** `/(student)/calendar` (StudentTimetableAndCalendarScreen), `/(student)` dashboard preview
**Data Source:** `useStudentTimetable(date)` → `GET /api/v1/school/self-service/student/timetable`

## Views

### Day View (default)
- Date navigation: previous/next week arrows, Today button
- Week day strip: filter chips for each day of the current week
- Holiday/weekend detection: empty state with holiday title
- Slot list: `TimetableAgendaList` with time, subject, teacher, room, period label
- Current period indicator: accent background + "Live" status
- Cancellation/substitution flags: strike-through + status indicator
- Exam schedules on the day: separate section with "Examination Timetable" header

### Week View
- Each day of the week as a section with date header
- Holiday/weekend/no-classes handling per day
- Slot agenda per day

### Events / Calendar View
- Monthly calendar feed from `GET /api/v1/school/calendar`
- Items: title, category, start date, venue
- Empty state when no events

## Slot Data (StudentTimetableSlot)

| Field | Description |
|-------|-------------|
| id | Slot identifier |
| periodOrder | Period sequence number |
| periodLabel | Period label (e.g., "1", "2") |
| slotType | Type of slot |
| isBreak | Break period flag |
| startTime / endTime | Clock time strings |
| startMinute / endMinute | Minutes of day |
| subjectId / subjectName / subjectCode | Subject information |
| colorHex | Subject color for accent bar |
| teacherId / teacherName | Teacher information |
| roomCode / roomName | Classroom information |
| activityType | Activity type |
| isCurrentPeriod | Current period flag |
| onlineJoinUrl | Online class link (when authorized) |
| activeOverride | Override: CANCELLED, SUBSTITUTE, UPDATED with reason and substitute teacher |

## Interaction

- Tap slot → navigate to subject detail (`/(student)/subjects/{subjectId}`) or calendar if no subject
- Date selection via week strip
- Pull-to-refresh
- Offline cache: timetable data written to `safe-cache` under `timetable_non_sensitive`

## Mobile Layout

- Agenda-based list (not desktop grid compressed to mobile)
- Compact time column (48dp width)
- Accent bar color from subject or default
- Overflow-safe: text truncation with ellipsis, flex wrapping

## Verification

- Actual backend timetable data used
- Current period determined by backend (`isCurrentPeriod`, `currentMinutesOfDay`)
- Schedule changes reflected via `activeOverride`
- No fictional class information displayed