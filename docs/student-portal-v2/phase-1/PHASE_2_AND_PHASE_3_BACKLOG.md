# Phase 2 & Phase 3 Backlog

## Phase 2 — Academic Functionality Completion
- Rich subject detail pages (`/portal/student/subjects/[subjectId]`) with full chapter/topic progress tree and direct lesson player.
- Lesson reader route (`/portal/student/learning/lessons/[lessonId]`) with block rendering, mark-complete persistence, and private video streaming.
- Homework file attachment upload directly on web (parity with mobile upload endpoint).
- Interactive attendance correction submission modal and student leave request flow directly from Attendance calendar.
- Monthly grid view toggle on Student Calendar alongside chronological agenda view.
- Multi-exam performance trend chart across terms (once multiple published results exist).
- Historical academic session selector inside My Profile / Results / Attendance (read-only archived mode).

## Phase 3 — Services, Mobile Sync & Acceptance
- Full library catalog browse & reservation workflow on web (currently borrowed loans & renew are connected).
- Transport live tracking status and hostel outpass request UI on web.
- Certificate request workflow & downloadable acknowledgement receipts inside My Documents.
- Live PostgreSQL end-to-end Playwright suite using `SPS-DEMO-001` (`student@sunrise-demo.local`) once Docker PostgreSQL (`55432`/`55433`) is started.
- Pre-existing unrelated TypeScript errors outside Phase 1 scope: 9 files in `apps/web/src/app/(portal)/portal/hr/*/page.tsx` and 1 test file `apps/web/src/server/marketing/sales-workspace.test.ts`.
