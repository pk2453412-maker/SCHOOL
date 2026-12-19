# LMS Workflow — Phase 4

**Screens:** `/(student)/learning` (classes), `/(student)/materials` (study materials), `/(student)/subjects/[id]` (subject detail), `/(student)/lessons/[id]` (lesson detail), `/(student)/courses/[id]` (course detail)
**Data Source:** `useStudentAcademics()` → `GET /api/v1/school/self-service/student/academics`, `useStudentLessonDetail(id)` → `GET /api/v1/school/self-service/student/lessons/{id}`

## Subject Directory

From `StudentAcademicsResponse.subjects` (StudentSubjectItem):
- id, code, name, shortName, category, colorHex, description
- teachers array (id, name, officialEmail)
- courseId, coursesCount
- publishedLessonsCount, studentCompletedLessonsCount
- materialsCount, pendingAssignmentsCount, totalAssignmentsCount, quizzesCount
- syllabus: title, teacherReportedPct (distinct from student progress), chapters with teacherStatus and topic counts

## Study Materials Library (`/materials`)

From `StudentAcademicsResponse.materials` (StudentMaterialItem):
- id, title, description, materialKind (PDF, Image, Video, Presentation, Lesson, Note, Chapter, External Link, etc.)
- subjectId, subjectName, subjectCode
- chapterId, chapterTitle
- externalUrl (approved external resources)
- fileAssetId, fileName, mimeType, sizeBytes
- publishedAt, streamUrl

Features:
- Search by title, subject name, chapter title
- Subject filter chips
- Material type filter chips
- File-type icons (ExternalLink, Video, FileImage, FileText)
- Metadata: file size (formatBytesCompact), publication date
- Document viewer for streamUrl, external link opening for approved URLs

## Lesson Detail (`/lessons/[id]`)

From `StudentLessonDetail`:
- id, title, summary, courseId, courseTitle
- subject (id, name, code), chapter (id, title, chapterNumber), topic
- publishedAt, revisionNumber
- blocks: content blocks (HEADING, PARAGRAPH, CALLOUT, KEY_POINT, VIDEO, EXTERNAL_LINK)
- resources: title, resourceKind, externalUrl, fileAssetId, fileName, mimeType, sizeBytes, durationSeconds
- progress: opened, firstOpenedAt, completed, completedAt
- prevLessonId/nextLessonId for navigation

Features:
- Content blocks renderer (no surrounding UI clutter)
- Attachments/resources with document viewer links
- Mark as completed action (POST to lesson progress endpoint)
- Previous/next lesson navigation
- No autoplay for videos/audio
- Progress tracking on open (OPENED action)

## Course Detail (`/courses/[id]`)

Tabs: Lessons, Discussions
- Lessons list with completion status
- Class discussions thread list with messages
- Message composer for student questions
- Moderated communication (no unrestricted student-to-student messaging)

## Subject Detail (`/subjects/[id]`)

Tabs: Overview, Materials, Homework, Progress
- Overview: metrics, teachers, syllabus description, courses, lessons list
- Materials: subject-specific materials
- Homework: subject-specific assignments with status
- Progress: lesson completion %, teacher-reported syllabus progress bar, chapter list

## Access Control

- Only subjects belonging to student's active enrollment
- Class, subject, and student access restrictions respected
- Unpublished LMS content not accessible
- Teacher-reported curriculum progress distinguished from student personal progress
- No invented completion percentages