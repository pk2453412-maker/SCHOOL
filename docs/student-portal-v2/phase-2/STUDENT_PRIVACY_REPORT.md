# Student Privacy & Safeguarding Report (Phase 2)

- **Own-Record Scoping**: Every academic API resolves identity exclusively from the verified server session (`getVerifiedSchoolActor` + `StudentAccountLink`). Client-supplied student IDs cannot broaden scope.
- **Teacher Contact Boundaries**: `StudentSubjectsView` and `StudentSubjectDetailView` expose only teacher display name and school-approved `officialEmail`. No personal phone numbers, home addresses, or HR records are exposed.
- **Published-Content Guards**: Draft lessons, unpublished homework, unpublished exam schedules, unpublished marks, unapproved evaluation drafts, and quiz answer keys prior to release remain strictly gated server-side.
- **Safe Content Rendering**: `StudentLessonReaderView` renders all 15 `lessonBlockSchema` types as structured React nodes — zero `dangerouslySetInnerHTML`, zero executable HTML/JS, zero video autoplay.
- **Document Protection**: PDFs and media stream through authenticated school endpoints (`/api/v1/school/lms/materials/[id]/stream`, `/admit-cards/[id]/pdf`, `/report-cards/[id]/pdf`) without exposing private storage keys or tokens.
- **No Public Rankings / No Trackers**: Multi-exam trends display only the authenticated student's own scores. No advertising trackers or social features exist.
