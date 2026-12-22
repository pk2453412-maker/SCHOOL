# 10 — Phase 2 Remaining Work & Deferred Enhancements

## Genuine Backend / Workflow Enhancements for Phase 2
1. **Student Leave Approval Endpoint for Class Teachers**: `GET /api/v1/school/self-service/teacher/class-teacher` lists `pendingLeaveRequests` cleanly, and Phase 1 renders them honestly; Phase 2 should add/wire approve/reject action endpoints with audit logging.
2. **Attendance Correction Request Submission UI**: History tab displays existing `corrections`; Phase 2 can add a guided "Request Correction" modal mapped to the school's approval policy.
3. **Custom Personal Teacher Tasks**: `GET /api/v1/school/self-service/teacher/tasks` currently aggregates system-derived tasks (`ATTENDANCE`, `HOMEWORK`, `MARKS`, `LESSON_PLAN`, `LEAVE`, `MEETING`). Phase 2 can add personal CRUD tasks if needed.
4. **Expanded Teacher-Scoped Search API**: `/portal/teacher/search` currently searches assigned students via `/api/v1/school/self-service/teacher/students?q=...` and teaching navigation. Phase 2 can add unified backend search across homework, announcements, and study materials scoped strictly to the teacher's classes.
5. **Report Card Print / Remarks Publishing**: Class teacher remark drafts are wired in `/portal/teacher/class-teacher`; Phase 2 should complete report-card preview, print, and bulk publishing workflows with full authorization verification.
6. **File Attachments in Parent Messages & Homework**: Add attachment upload/preview parity matching mobile workflows using the existing file-asset infrastructure.
7. **Keyboard Grid Navigation in Marks Entry**: Enhance `TeacherMarksPanel` with arrow-key/Enter traversal and dirty-state navigation guards.
8. **Full Visual Parity Comparison Against Live Android Device**: When host RAM permits running the Android emulator alongside the web server, capture fresh side-by-side screenshots of `apps/mobile/app/(teacher)/*` vs `/portal/teacher/*`.
9. **Full `next build --webpack` and `apps/web tsc --noEmit`**: Host currently has very low free RAM (`0.02 GB` free / `15.47 GB` total while multiple background apps/servers run), causing Node's default 4 GB heap ceiling to OOM during full web production build/typecheck. Run on CI or a higher-RAM session to verify full green production build.
