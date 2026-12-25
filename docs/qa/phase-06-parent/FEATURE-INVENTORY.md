# Parent Portal feature inventory

Generated from the Parent role template, navigation configuration, website/native route files, Parent/Guardian API paths and representative test source. Source counts describe discovery only; they do not establish authenticated workflow coverage.

- **Role template:** PARENT, 29 grants and 29 unique permission keys. Linked-child access and guardian relationship permissions remain enforced in the server services.
- **Website route pages:** 23 files under `apps/web/src/app/(self-service)/portal/parent`.
- **Configured navigation:** 24 entries across 5 groups. Attendance, academics, fees, documents, notifications and optional school services are gated by child relationship capabilities.
- **Android route screens:** 21 dedicated screens plus the Parent tab layout. Shared account/notification screens are not counted as Parent-specific screens.
- **Parent/Guardian API routes:** 30 route files under Parent self-service, Parent mobile and Guardian API namespaces. Shared school fee, payment, account and notification routes also serve this portal but are not included in that directory count.
- **PWA:** Parent uses the responsive website route tree and shared web manifest/service worker. Installation, offline, update and push runtime behavior requires browser evidence.
- **Representative automated test sources:** 10; run status is recorded in TEST-RESULTS.md. Buttons/actions are not enumerated because shared components and record policies render actions dynamically.

## Navigation and platform source map

| Group | Feature | Website route | Capability gate | Android source evidence |
| --- | --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/parent` | Parent route / account policy | `apps/mobile/app/(parent)/index.tsx` |
| Workspace | My Children | `/portal/parent/children` | Parent route / account policy | `apps/mobile/app/(parent)/child-profile.tsx` |
| Workspace | Calendar | `/portal/parent/calendar` | Parent route / account policy | `apps/mobile/app/(parent)/calendar.tsx` |
| Workspace | Notifications | `/portal/account/notifications` | Parent route / account policy | Shared native route; no one-to-one Parent screen file |
| Academics | Timetable | `/portal/parent/timetable` | academics | `apps/mobile/app/(parent)/timetable.tsx` |
| Academics | Attendance | `/portal/parent/attendance` | attendance | `apps/mobile/app/(parent)/attendance.tsx` |
| Academics | Subjects & Syllabus | `/portal/parent/subjects` | academics | `apps/mobile/app/(parent)/academics.tsx` |
| Academics | Homework & Assignments | `/portal/parent/homework` | academics | `apps/mobile/app/(parent)/homework.tsx`, `apps/mobile/app/(parent)/homework/[id].tsx` |
| Academics | Learning Resources | `/portal/parent/learning` | academics | `apps/mobile/app/(parent)/academics.tsx` |
| Academics | Examinations & Results | `/portal/parent/examinations` | academics | `apps/mobile/app/(parent)/examinations.tsx`, `apps/mobile/app/(parent)/performance.tsx` |
| School Services | Fees & Dues | `/portal/parent/fees` | fees | `apps/mobile/app/(parent)/fees.tsx` |
| School Services | Payments & Receipts | `/portal/parent/payments` | fees | `apps/mobile/app/(parent)/fees.tsx`, `apps/mobile/app/(parent)/payment-return.tsx` |
| School Services | Transport | `/portal/parent/transport` | hasTransport | `apps/mobile/app/(parent)/transport-hostel.tsx` |
| School Services | Library | `/portal/parent/library` | hasLibrary | `apps/mobile/app/(parent)/library.tsx` |
| School Services | Hostel | `/portal/parent/hostel` | hasHostel | `apps/mobile/app/(parent)/transport-hostel.tsx` |
| School Services | Leave Requests | `/portal/parent/leave` | attendance | `apps/mobile/app/(parent)/leave.tsx` |
| School Services | Documents | `/portal/parent/documents` | documents | `apps/mobile/app/(parent)/documents.tsx` |
| School Services | My Requests | `/portal/account/requests` | Parent route / account policy | `apps/mobile/app/(parent)/more.tsx` |
| Communication | Teacher Communication | `/portal/parent/messages` | academics | `apps/mobile/app/(parent)/messages.tsx`, `apps/mobile/app/(parent)/conversations/[id].tsx` |
| Communication | Parent-Teacher Meetings | `/portal/parent/meetings` | academics | `apps/mobile/app/(parent)/meetings.tsx` |
| Communication | School Announcements | `/portal/parent/announcements` | notifications | `apps/mobile/app/(parent)/messages.tsx` |
| Account | My Profile | `/portal/parent/profile` | Parent route / account policy | `apps/mobile/app/(parent)/child-profile.tsx` |
| Account | Settings | `/portal/parent/settings` | Parent route / account policy | `apps/mobile/app/(parent)/more.tsx` |
| Account | Help & Support | `/portal/parent/help` | Parent route / account policy | `apps/mobile/app/(parent)/more.tsx` |

## Website page files

- `/portal/parent/academics` — `apps/web/src/app/(self-service)/portal/parent/academics/page.tsx`
- `/portal/parent/announcements` — `apps/web/src/app/(self-service)/portal/parent/announcements/page.tsx`
- `/portal/parent/attendance` — `apps/web/src/app/(self-service)/portal/parent/attendance/page.tsx`
- `/portal/parent/calendar` — `apps/web/src/app/(self-service)/portal/parent/calendar/page.tsx`
- `/portal/parent/children` — `apps/web/src/app/(self-service)/portal/parent/children/page.tsx`
- `/portal/parent/documents` — `apps/web/src/app/(self-service)/portal/parent/documents/page.tsx`
- `/portal/parent/examinations` — `apps/web/src/app/(self-service)/portal/parent/examinations/page.tsx`
- `/portal/parent/fees` — `apps/web/src/app/(self-service)/portal/parent/fees/page.tsx`
- `/portal/parent/help` — `apps/web/src/app/(self-service)/portal/parent/help/page.tsx`
- `/portal/parent/homework` — `apps/web/src/app/(self-service)/portal/parent/homework/page.tsx`
- `/portal/parent/hostel` — `apps/web/src/app/(self-service)/portal/parent/hostel/page.tsx`
- `/portal/parent/learning` — `apps/web/src/app/(self-service)/portal/parent/learning/page.tsx`
- `/portal/parent/leave` — `apps/web/src/app/(self-service)/portal/parent/leave/page.tsx`
- `/portal/parent/library` — `apps/web/src/app/(self-service)/portal/parent/library/page.tsx`
- `/portal/parent/meetings` — `apps/web/src/app/(self-service)/portal/parent/meetings/page.tsx`
- `/portal/parent/messages` — `apps/web/src/app/(self-service)/portal/parent/messages/page.tsx`
- `/portal/parent/page.tsx` — `apps/web/src/app/(self-service)/portal/parent/page.tsx`
- `/portal/parent/payments` — `apps/web/src/app/(self-service)/portal/parent/payments/page.tsx`
- `/portal/parent/profile` — `apps/web/src/app/(self-service)/portal/parent/profile/page.tsx`
- `/portal/parent/settings` — `apps/web/src/app/(self-service)/portal/parent/settings/page.tsx`
- `/portal/parent/subjects` — `apps/web/src/app/(self-service)/portal/parent/subjects/page.tsx`
- `/portal/parent/timetable` — `apps/web/src/app/(self-service)/portal/parent/timetable/page.tsx`
- `/portal/parent/transport` — `apps/web/src/app/(self-service)/portal/parent/transport/page.tsx`

## Android screen files

- `apps/mobile/app/(parent)/academics.tsx`
- `apps/mobile/app/(parent)/attendance.tsx`
- `apps/mobile/app/(parent)/calendar.tsx`
- `apps/mobile/app/(parent)/child-profile.tsx`
- `apps/mobile/app/(parent)/conversations/[id].tsx`
- `apps/mobile/app/(parent)/documents.tsx`
- `apps/mobile/app/(parent)/examinations.tsx`
- `apps/mobile/app/(parent)/fees.tsx`
- `apps/mobile/app/(parent)/homework.tsx`
- `apps/mobile/app/(parent)/homework/[id].tsx`
- `apps/mobile/app/(parent)/index.tsx`
- `apps/mobile/app/(parent)/leave.tsx`
- `apps/mobile/app/(parent)/library.tsx`
- `apps/mobile/app/(parent)/meetings.tsx`
- `apps/mobile/app/(parent)/messages.tsx`
- `apps/mobile/app/(parent)/more.tsx`
- `apps/mobile/app/(parent)/payment-return.tsx`
- `apps/mobile/app/(parent)/performance.tsx`
- `apps/mobile/app/(parent)/search.tsx`
- `apps/mobile/app/(parent)/timetable.tsx`
- `apps/mobile/app/(parent)/transport-hostel.tsx`
- Tab layout: `apps/mobile/app/(parent)/_layout.tsx`.

## Parent/Guardian API route files

- `apps/web/src/app/api/v1/guardian/front-office/pickup-requests/route.ts`
- `apps/web/src/app/api/v1/guardian/hostel/leave-requests/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/academics/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/assets/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/attendance/detail/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/attendance/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/calendar/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/documents/[fileAssetId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/documents/certificates/[certId]/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/documents/id-card/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/documents/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/examinations/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/fees/structure/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/homework/[id]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/homework/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/hostel/consent/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/hostel/leave/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/leave/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/library/loans/[loanId]/renew/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/library/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/meetings/[bookingId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/meetings/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/messages/[conversationId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/messages/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/profile/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/report-cards/[id]/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/report-cards/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/results/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/timetable/route.ts`
- `apps/web/src/app/api/v1/school/self-service/parent/transport-hostel/route.ts`

## Representative tests

- `tests/qa/parent-dashboard-metrics.test.ts`
- `apps/mobile/tests/mobile-parent-workflows.test.tsx`
- `apps/web/src/features/self-service/ParentFinanceCenter.test.tsx`
- `apps/web/src/features/self-service/ParentPortalV2.test.ts`
- `apps/web/src/features/self-service/ParentAttendancePanel.test.tsx`
- `apps/web/src/features/self-service/ParentDocumentsPanel.test.tsx`
- `apps/web/src/features/self-service/ParentLearningPanel.test.tsx`
- `apps/web/src/features/self-service/ParentMeetingsPanel.test.tsx`
- `apps/web/src/features/self-service/ParentMeetingsService.test.ts`
- `packages/students/src/guardian-access.test.ts`

## Data and permission boundary

- The web Parent shell resolves verified guardian relationships from PostgreSQL and restores a saved child only when it remains in the authorized linked-child set.
- Parent dashboard, attendance, homework, examinations, fee ledger, messages, meetings, library, transport/hostel and documents use the existing verified guardian services or authorized school fee APIs.
- Website/PWA and Android share server permissions and linked-child policy. Android query keys include the selected student and workspace epoch; switching removes the prior child's private cached records.
- Database persistence, payment confirmation, cross-portal workflow, school branding, document rendering and location updates require the isolated QA database/storage and sandbox integrations.
