# Physical Device Checklist — Phase 4

**Note:** Physical device testing was not performed in this session due to lack of device/emulator access. This checklist provides exact instructions for owner testing.

## Test Environment

- Android device (API 24+) or Android emulator
- Expo development build or Expo Go
- Backend running in QA/development environment
- Test school: Sunrise Public School (SPS-DEMO-001)
- Test student: Aarav Sharma (SPS-STU-001)

## Setup Instructions

1. Install dependencies: `pnpm install` (at repo root)
2. Start mobile app: `pnpm --filter @arclivo/mobile start`
3. For Android: `pnpm --filter @arclivo/mobile android` (requires Android SDK)
4. Or scan QR code with Expo Go on physical device
5. Configure environment to point to QA backend
6. Do NOT use production credentials

## Test Checklist

### Authentication
- [ ] School selection (SPS-DEMO-001)
- [ ] Student login with Aarav Sharma credentials
- [ ] Session restoration after app restart
- [ ] Biometric lock (if supported)
- [ ] Sign out clears data

### Dashboard
- [ ] Home screen loads with actual student data
- [ ] Next class shows correct subject/teacher/time
- [ ] Daily summary metrics are accurate
- [ ] Today's schedule displays classes
- [ ] Pending homework count is correct
- [ ] Attendance percentage is accurate
- [ ] Context-aware states (holiday, weekend, exam period)

### Timetable
- [ ] Day view renders correctly
- [ ] Week view renders correctly
- [ ] Date selection works
- [ ] Current period indicator works
- [ ] Slot tap navigates to subject

### Subjects & Learning
- [ ] Subject directory shows enrolled subjects only
- [ ] Subject detail tabs work (Overview, Materials, Homework, Progress)
- [ ] Lesson detail opens with content
- [ ] Prev/next lesson navigation works
- [ ] Study materials load with filters
- [ ] Document preview opens PDFs
- [ ] Videos do not autoplay

### Homework
- [ ] Homework list loads with correct statuses
- [ ] Filters work (Due today, Upcoming, Overdue, etc.)
- [ ] Homework detail shows all metadata
- [ ] Text response can be entered
- [ ] File attachment selection works (camera/gallery)
- [ ] Attachment preview and removal works
- [ ] Save draft works
- [ ] Submit works and gets backend confirmation
- [ ] Draft is not presented as submission
- [ ] Submission locked state works

### Feedback
- [ ] Teacher feedback loads after submission review
- [ ] Marks display correctly
- [ ] Only own feedback visible

### Attendance
- [ ] Overall percentage is accurate
- [ ] Today's status is correct
- [ ] Monthly calendar renders
- [ ] Day detail opens correctly
- [ ] Correction request submits successfully
- [ ] Unmarked is not shown as absent

### Examinations
- [ ] Examination list loads
- [ ] Bucket filters work (Upcoming, Active, Completed)
- [ ] Examination timetable displays
- [ ] Admit card PDF opens
- [ ] Published results accessible

### Results
- [ ] Results load with subject breakdown
- [ ] Report cards preview correctly
- [ ] PDF download works
- [ ] Unpublished results not accessible

### Documents
- [ ] Digital ID card front/back displays
- [ ] ID card PDF downloads
- [ ] Certificates list displays
- [ ] Certificate request submits
- [ ] Document center search works
- [ ] All document types accessible

### School Services
- [ ] Library catalog search works
- [ ] Book reserve/renew works
- [ ] Transport info displays
- [ ] Hostel info displays (if enrolled)
- [ ] Leave request submits
- [ ] Profile correction request submits

### Notifications & Communication
- [ ] Notifications list displays
- [ ] Notices list displays
- [ ] Teacher directory displays
- [ ] Discussion threads readable

### Search
- [ ] Search returns results across categories
- [ ] Category filters work

### Settings
- [ ] Language switch (English ↔ Hindi)
- [ ] Theme switch (System, Light, Dark)
- [ ] Sign out works

### Localization
- [ ] All text displays in English
- [ ] All text displays in Hindi
- [ ] No mixed-language headings
- [ ] School content preserved in original language

### Themes
- [ ] Light theme consistent
- [ ] Dark theme consistent
- [ ] System theme follows device
- [ ] Official documents not inverted in dark mode

### Privacy & Security
- [ ] No other student's data visible
- [ ] Administrative screens inaccessible
- [ ] Unpublished content inaccessible
- [ ] Logout clears all sensitive data

### Performance
- [ ] App startup time acceptable
- [ ] Dashboard loads within acceptable time
- [ ] Timetable renders smoothly
- [ ] No crashes on navigation

## Mark Verification As

Each item: PASS / FAIL / N/A / PENDING

## Evidence

Capture screenshots for each PASS item with fictional data.
Record any failures in BUG_FIX_REGISTER.md.