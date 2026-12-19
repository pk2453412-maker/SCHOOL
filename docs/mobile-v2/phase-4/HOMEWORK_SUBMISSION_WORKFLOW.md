# Homework Submission Workflow — Phase 4

**Screens:** `/(student)/homework` (list), `/(student)/homework/[id]` (detail + submission)
**Data Source:** `useStudentHomework()` → `GET /api/v1/school/self-service/student/homework`
**Submit Endpoint:** `POST /api/v1/school/lms/assignments/{id}/submit` (studentHomeworkSubmit)
**Upload Endpoint:** `POST /api/v1/mobile/student/homework/{id}/upload` (studentHomeworkUpload)

## Homework List (`/homework`)

Classification of each assignment (StudentHomeworkItem):
- NOT_STARTED → "Not started"
- DRAFT → "Draft saved"
- SUBMITTED / SUBMITTED_LATE / RESUBMITTED / UNDER_REVIEW → "Submitted"
- REVIEWED / GRADED → "Reviewed"
- RETURNED_FOR_CORRECTION → "Returned for correction"
- Due date today → "Due today"
- Past due → "Overdue"
- Future due → "Upcoming"

Filters: All, Due today, Upcoming, Overdue, Submitted, Reviewed, Returned for correction
Subject filters from assignment subjects
Personal Planner tab (separate local storage, not school data)
Upcoming examinations section

## Homework Detail (`/homework/[id]`)

### Assignment Metadata
- Assignment type, status pill with tone
- Title, subject, teacher
- Assigned date, due date, max marks
- Instructions text

### Teacher Materials
- Attachment list with file name, size, MIME type
- Document viewer links for teacher-attached files

### Published Feedback
- Marks: obtained / max, letter grade
- Feedback entries: text, date, attachment links

### Submission Form
- Written response text input (multiline)
- Reference URL input (when submission mode allows)
- File attachments (AssignmentUpload component):
  - File selection via expo-document-picker / expo-image-picker / expo-camera
  - Attachment preview with name and remove option
  - File validation (backend-enforced types and limits)
  - Upload progress tracking
- Local draft persistence (AsyncStorage) on every change:
  - responseText, externalRefUrl, attachmentAssetIds, attachmentNames
  - Distinguishes "saved locally (not yet submitted)" from server submission
- Save Draft button (submits to server as draft action)
- Submit / Resubmit button with confirmation dialog
- Submission locked state when not editable (no Submit button shown)
- Duplicate submission prevention via idempotency key (createIdempotencyKey)
- Backend confirmation required before reporting success
- On success: clears local draft, invalidates homework + dashboard queries

## Submission Status Enforcement

| Server Status | UI Behavior |
|---------------|-------------|
| NOT_STARTED | Submission form available |
| DRAFT | Submission form available, draft indicator |
| SUBMITTED / SUBMITTED_LATE / RESUBMITTED / UNDER_REVIEW | Locked, submission info shown |
| REVIEWED / GRADED | Locked, marks and feedback shown |
| RETURNED_FOR_CORRECTION | Resubmission allowed |

## Error Handling

- Network errors: concise error message, no false success
- Upload failure: error shown, local draft preserved
- Validation errors: inline error text
- Session errors: redirect to sign-in

## Local Draft Protection

- Stored in AsyncStorage keyed by schoolId:userId:assignmentId
- Cross-user/school isolation enforced in read functions
- Cleared on successful submission
- Cleared on logout via `clearStudentLocalWorkspaceData()`
- Never presented as completed server submission