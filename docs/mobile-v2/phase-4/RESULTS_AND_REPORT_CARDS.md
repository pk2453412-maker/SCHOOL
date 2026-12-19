# Results and Report Cards — Phase 4

**Screen:** `/(student)/results` (StudentResultsAndProgressScreen)
**Data Sources:**
- `useStudentResults(academicSessionId)` → `GET /api/v1/school/self-service/student/results`
- `useStudentAttendance(undefined, academicSessionId)` → attendance for context
- `useStudentExaminations(academicSessionId)` → examination context

## Results Response (`StudentResultsResponse`)

- academicSessionId, isArchivedSession
- availableSession: historical academic sessions
- results: StudentResultItem[] (published results)
- reportCards: report card list with pdfUrl, issuedAt, examination info, resultVersion.isPublished

## Student Result Item

- id, examinationId
- obtainedMarksTotal, maxMarksTotal, percentage, overallGrade, gpa
- status (PASSED/FAIL/etc.), rankInClass, rankInSection (only when rankingEnabled)
- examination: id, code, name, status, termName, examTypeName, startDate, rankingEnabled
- academicClass: id, name
- remarks: role, text (class teacher remarks)
- subjectResults: subject, obtainedMarks, maxMarks, percentage, grade, status, remark

## UI Sections

### Session Selector
- Historical sessions shown as filter chips
- Archived sessions marked with "(Archived)"
- Current session default

### Core Academic Metrics (3 ListRows)
- Attendance → attendance screen (with percentage)
- Examinations → examinations screen (with admit card note)
- Certificates → certificates screen

### Performance Trend (`TrendChart`)
- Shown when 2+ examination results exist
- X-axis: examination codes/names
- Y-axis: percentage values
- Unit: "%"

### Report Cards
- List with examination name, issued date, "Official PDF" subtitle
- Press → document viewer with report card PDF URL
- Preserves official document formatting

### Published Marks (per examination)
- Examination name, total marks, percentage, overall grade
- Class position (when rankingEnabled and rankInClass available)
- Subject-wise breakdown:
  - Subject name, obtained/max marks, grade
  - Progress bar (ratio visualization)
  - Teacher remark (when published)
- Teacher remarks (class teacher and others)

## Access Control

- Only published results accessible (`resultVersion.isPublished` for report cards)
- Unpublished results never exposed
- Archived sessions: read-only, clearly marked
- No comparative rankings unless rankingEnabled and authorized by school
- No public student rankings or comparisons unless school policy allows

## Verification

- Backend is authoritative source for all marks, grades, percentages
- No mobile-side calculation of results
- Official PDF download via existing ERP report card generation service