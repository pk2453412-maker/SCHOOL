# Enterprise Learning Management System (LMS) Architecture

## Overview

Arclivo School Cloud operates a centralized, multi-tenant LMS inside the shared ERP platform (`packages/lms`, `apps/web/src/server/lms/*`, `apps/worker`). Schools share identical LMS workflows while maintaining strict PostgreSQL tenant isolation (`lms_*` tables with composite `[id, school_id]` foreign keys and `ENABLE` + `FORCE ROW LEVEL SECURITY`).

## Package Structure (`packages/lms`)

- Core domain engines: `classrooms`, `courses`, `syllabus`, `chapters`, `topics`, `lessons`, `lesson-plans`, `resources`, `videos`, `homework`, `assignments`, `submissions`, `rubrics`, `grading`, `feedback`, `question-bank`, `quizzes`, `attempts`, `discussions`, `progress`, `calendar`, `analytics`, `reports`, `policies`, and `jobs`.
- Server-only boundary: Answer keys, grading evaluators, internal exam synchronization, and storage path resolution live strictly server-side (`server-only`).
- Background execution: BullMQ queue `arclivo-lms` (`LMS_QUEUE_NAME`) processes 12 idempotent background job types with bounded concurrency inside `apps/worker`.

Personal LMS reads for students and verified academic guardians are limited to active course enrollments whose student enrollment and course belong to the server-selected academic session. Guardian requests select one child, which is checked against the verified active academic relationships on every request. Student and guardian lesson responses use only the lesson's `publishedRevisionId`, require that revision to be approved, and schema-validate and sanitize its blocks. Published course materials are further scoped to the enrolled course's branch, subject, and classroom, including on private streaming requests. The student self-service learning page renders text lesson blocks, links to authorized downloads, and plays private video materials through the range-stream endpoint.

Teacher self-service supports assigned-class daily attendance and a limited homework lifecycle: assigned-class text homework can be saved as a draft, published only with a separate homework publish permission, and reviewed/graded within the teacher's assigned scope. Publishing grade feedback requires its distinct permission. File attachment review, examination marks entry, and other staff workflows remain unavailable in this portal slice.
