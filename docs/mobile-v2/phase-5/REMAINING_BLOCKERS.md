# Remaining Blockers — Phase 5

These gaps prevent a truthful COMPLETE verdict. Local implementation and isolated unit/visual-capture checks pass where reported, but no real QA backend journeys were verified.

1. **Integration stability:** the isolated PostgreSQL and Redis services, migrations, QA storage and the local web target have been verified. Some authenticated requests encounter database connection timeouts in this environment. The isolated worker and connected delivery scenarios still need their own evidence.
2. **Role and device evidence:** Parent and Teacher authenticated successfully via the mobile API, and the Parent fixture has two linked children. Class Teacher is assigned to the same Teacher fixture. The dedicated fixture credentials are in the ignored `.env.test.mobile-accounts`. Native app sign-in and separately authenticated Class Teacher evidence remain open.
3. **Payments and delivery:** no isolated financial fixtures or sandbox payment/notification provider configuration was confirmed. Payment, email, SMS, push, and messaging operations were not invoked.
4. **Device testing:** `adb` is unavailable. Native Android/iOS rendering, device login, TalkBack, keyboard navigation, and device performance were not tested. Offline Chrome fixture screenshots are available but do not substitute for native-device evidence.
5. **Parent capabilities:** the Parent academics screen now links published report cards through child-scoped endpoints. Verify download with an issued PDF fixture. Parent timetable, upcoming examination schedule, calendar and events list, library loans, teacher directory and conversation detail still have gaps.
6. **Unsupported/incomplete Teacher capabilities:** no combined task inbox, weekly schedule, class roster/profile, lesson material authoring, quiz authoring, syllabus progress, class announcements, or complete Class Teacher workspace is established by current routes.
7. **Connected workflows:** the API runner can now use linked fictional accounts. Full payment, homework submission and evaluation, results publication, and native device journeys still need passing evidence.

Phase 5 stays PARTIAL until these gaps and the missing end-to-end evidence are addressed.
