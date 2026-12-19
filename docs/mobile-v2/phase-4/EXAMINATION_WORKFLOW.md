# Examination Workflow — Phase 4

**Screens:** `/(student)/examinations` (list), `/(student)/examinations/[id]` (detail)
**Data Source:** `useStudentExaminations(academicSessionId)` → `GET /api/v1/school/self-service/student/examinations`

## Examination List

From `StudentExaminationItem`:
- id, code, name, status
- bucket: UPCOMING / ACTIVE / COMPLETED
- startDate, endDate, termName, examTypeName
- instructions, eligible, seatNumber, seatHall
- admitCard: id, cardNumber, issuedAt, pdfUrl (when issued)
- hasPublishedResult
- subjects: id, name, code, maxMarks, passingMarks
- schedule: subject, date, start/end minutes, duration, sessionSlot, room, instructions
- preparation: syllabuses, materials, practiceQuizzes

Filters: All, Upcoming, Active, Completed
Chronological timetable: all exam subject slots sorted by date and time

### Per-Examination Row
- Name, date range, term
- Bucket tone: ACTIVE (warning), COMPLETED (success), UPCOMING (info)
- Admit card section: card number, seat number, "Open admit card" button → document viewer PDF
- Chevr-on to examination detail

## Examination Detail (`/examinations/[id]`)

### Header Section
- Date range, eligibility status
- Seat hall and seat number
- Instructions text
- Action buttons: Open admit card (if admitted), View published results (if hasPublishedResult)

### Examination Timetable
- Subject-wise schedule: subject name/code, date, start–end time, duration, room
- Session slot indicator

### Preparation Section
- Syllabuses: title, subject, chapter count → learning
- Materials: title, kind → document viewer (when fileAssetId)
- Practice quizzes: title, duration, max marks → quiz runner

## Admit Card

- PDF preview via document viewer (`/shared/document-viewer`)
- Sensitive document flag (`sensitive: "1"`)
- Respects issuance and eligibility policies
- No unofficial admit card generation

## Results Access

- From examination detail: "View published results" → `/(student)/results`
- From examinations list: quick link to published results
- Only published results accessible — unpublished content never exposed

## Verification

- Actual examination records from backend
- No unpublished examination content exposed
- Ordinary classes clearly distinguished from examination schedules
- Admit cards are official school-issued documents only