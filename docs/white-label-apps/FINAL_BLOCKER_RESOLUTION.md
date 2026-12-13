# Final blocker resolution

## Database repair

Prisma applied all 47 migrations to a fresh isolated PostgreSQL 17 database using the restricted migration login. A repeated deploy on the 46-migration intermediate state found no pending migrations. The development seed inserted seven fictional ERP schools. The white-label integration test passed using a separate restricted runtime login on the full schema. The history guard accepted the complete real history and refused a simulated checksum mismatch in an isolated schema.

The earliest failing migration was `20261212000100_support_operations`. Its attachment foreign key referenced `ticket_messages(id,ticket_id)` before that pair had a unique constraint. The primary key on `id` already excludes duplicates in that pair. The repair uses the composite key already declared in Prisma and restricts message deletion while attachments reference it. The attachment and message independently enforce the same tenant-scoped ticket association. The later payroll fixes likewise extend primary-key uniqueness rather than introducing a new business uniqueness rule.

Subsequent clean runs exposed stale role permission column names, invalid enum and JSON literals, a stale register index column, missing payroll reference keys, and self-referential keys declared before their supporting indexes. The corrections preserve the existing permission scopes and composite tenant relationships. No deployed database or its recorded checksums were changed. No staging or production database was configured for inspection. The deployment command now compares all successful migration checksums against checked-in SQL and rejects drift before applying migrations. An existing environment with a historical patch must be reviewed by its operator before the guarded command can proceed.

The tests uncovered a number-series race between two unique indexes. The upsert now includes the predicate needed to infer the partial tenant index and the concurrent allocation test passed. A restrictive SELECT policy now applies when public website resolution and tenant context overlap. The draft visibility assertion then passed, while the suite's cleanup still failed on its attempted delete from the append-only checkpoint table.

## Previously skipped tests

The 30 earlier skips were the PostgreSQL-gated cases below. They're production regression gates. Most require a loopback PostgreSQL 17 runtime login, provisioning uses the separate platform test login, and distribution needs a fixture login and a separate runtime login. SEO also requires `RUN_DB_TESTS=1`; automation and SEO use `DATABASE_URL` in addition to the test URL. The initial enabled run had 48 passes, 12 failures and three cases blocked by fixture setup in the wider database configuration. The recorded results below include targeted reruns where noted.

| File | Test | Result |
| --- | --- | --- |
| `academics-isolation.test.ts` | isolates grade levels, subjects, timetables, and calendar items across schools under PostgreSQL RLS | passed |
| `analytics-isolation.test.ts` | enforces app.current_school_id RLS across bi_saved_reports and bi_audit_events | Passed on targeted rerun with both fixture schools and positive and negative assertions for reports and audit records |
| `attendance-isolation.test.ts` | isolates attendance policies, shifts, and leave types across schools under PostgreSQL RLS | passed |
| `automation-isolation.test.ts` | enforces app.current_school_id RLS across auto_workflows and prevents ledger tampering | failed |
| `cms-isolation.test.ts` | isolates CMS entries, admission applications, documents, and career submissions across schools | failed |
| `cms-isolation.test.ts` | prevents public website resolution from reading DRAFT notices or private applications | failed |
| `communication-isolation.test.ts` | isolates encrypted provider credentials, outbound messages, and webhook events across tenants under FORCE RLS | passed |
| `examinations-isolation.test.ts` | isolates exam types, grading scales, examination policies, and report card templates across schools under FORCE RLS | passed |
| `finance-payroll-isolation.test.ts` | isolates fee categories, chart of accounts, bank accounts, and payroll periods across schools under RLS | Passed on targeted rerun after updating stale fixture columns |
| `hrms-isolation.test.ts` | isolates employees, teacher profiles, compensation, bank details, and recruitment across schools | passed |
| `lms-isolation.test.ts` | isolates grading rubrics, question banks, quiz results, and digital classroom artifacts across tenants under FORCE RLS | passed |
| `mobile-isolation.test.ts` | isolates mobile school policies and offline sync operations across tenants | Fixture setup failed before case |
| `operations-isolation.test.ts` | isolates transport vehicle and hostel records under FORCE ROW LEVEL SECURITY | failed |
| `portal-dashboard-isolation.test.ts` | isolates school notifications across schools and recipients | Fixture setup failed before case |
| `portal-dashboard-isolation.test.ts` | rejects cross-school branch references in user_workspace_preferences | Fixture setup failed before case |
| `publishing-seo-isolation.test.ts` | isolates releases, SEO settings, redirects, and daily analytics strictly per school_id | failed |
| `student-isolation.test.ts` | isolates students, guardians, enrollments, documents, ID cards, and certificates across schools | Passed on targeted rerun after updating stale fixture columns |
| `website-isolation.test.ts` | blocks School B from reading School A websites, draft pages, releases, or preview tokens | passed |
| `website-isolation.test.ts` | rejects cross-school media references at PostgreSQL foreign-key level | passed |
| `website-isolation.test.ts` | prevents public website resolution from reading DRAFT pages or DRAFT releases | Assertion passed after RLS fix; cleanup failed |
| `website-isolation.test.ts` | isolates saved sections, draft checkpoints, and enforces draftVersion optimistic checks | passed |
| `website-isolation.test.ts` | isolates tenant component entitlements and user/school component favorites under PostgreSQL RLS | failed |
| `school-provisioning.integration.test.ts` | rolls back all provisioning writes and treats duplicate requests idempotently | passed |
| `school-provisioning.integration.test.ts` | deduplicates concurrent provisioning attempts using one stable test fixture | passed |
| `tenant-isolation.test.ts` | fails closed without context and blocks cross-tenant read, update, and delete | passed |
| `tenant-isolation.test.ts` | uses a restricted role and clears transaction-local context after rollback | passed |
| `tenant-isolation.test.ts` | isolates concurrent requests and rejects cross-school foreign keys | passed |
| `tenant-isolation.test.ts` | enforces global uniqueness and single active-primary/current records | passed |
| `tenant-isolation.test.ts` | allocates distinct tenant numbers under concurrent transactions | Passed after upsert fix |
| `school-app-distribution-rls.test.ts` | isolates three schools' published release pointers under the restricted login | Passed on targeted rerun |

An enabled rerun with all URL aliases exited 1 with 42 passes, three failed test cases and 18 cases skipped after suite setup errors, including 10-second hook timeouts. The final enabled run used 60-second hook and test limits and exited 1 with 53 passes, seven failed cases and three blocked by suite setup. Finance, payroll, student and analytics passed after correcting their fixtures. Remaining failures include fixture permission assumptions, restricted-role table permissions, and missing fixture schools in automation and SEO.

## Lint, type checking and build

Workspace lint started at 466 errors and ended with 74 errors and 100 warnings, with exit 1. Twenty-four of 25 workspace tasks passed. Focused lint passed for 32 changed async views, the corrected immutable declarations, and mobile administration's application details panel. The reserved React `children` prop errors in the parent panels were cleared without changing API payloads. Existing state-in-effect errors and full workspace lint remain open.

The checked-in TypeScript configuration resolves a generated Prisma client with 620 files and about 182 MB of source, including about 92 MB for the generated school model alone. The host has about 7.7 GiB of physical RAM and Node 24.11.1 defaults to a 2,240 MiB heap. Fresh generation was cancelled after prolonged CPU use. The standalone web type check was stopped under host memory pressure. The worker build exhausted a 3 GiB Node heap and exited 134. A serial web production build finished Webpack compilation in 4.8 minutes using the build worker and one build CPU, with a warning for BullMQ's optional Valkey client. The following TypeScript stage exhausted the 4 GiB Node heap and the build exited 1. No TypeScript or lint suppression was added. [Next.js memory guide](https://nextjs.org/docs/app/guides/memory-usage)

The native TypeScript preview fit within a 2 GiB Go memory target using disposable copies of the web and worker configurations without the retired `baseUrl` option. It initially reported 24 web errors. The web diagnostics passed after repairing the generated Prisma manifest accessor, the verified school-session type, and the readiness page's status handling. The worker diagnostic also passed. These were compiler diagnostics against the existing generated client. Fresh Prisma generation, the configured workspace commands, and the production build still need verification.

## Outstanding release evidence

The isolated PostgreSQL cluster was stopped, copied, started on a different loopback port, queried and stopped. The restored database contained all three distinct school application names, Android packages and PWA IDs, with 47 applied migration records. A separate copy of a disposable QA PKCS12 keystore exported the same certificate SHA-256 fingerprint. APK storage, branding storage, and the production backup and restoration workflow remain unverified.

| Fictional school | Android package | PWA manifest ID | Verified APK | Accessible PWA |
| --- | --- | --- | --- | --- |
| Sunrise Public School | `com.arclivolabs.school.sunrisepublicschool` | `/app/sunrise-public-school/` | None | None |
| Oxford International School | `com.arclivolabs.school.oxfordinternationalschool` | `/app/oxford-international-school/` | None | None |
| Green Valley School | `com.arclivolabs.school.greenvalleyschool` | `/app/green-valley-school/` | None | None |

APK version, file size, hash, signing verification, installation and upgrade results are unavailable. PWA application, manifest and installation URLs, authenticated sessions, Home Screen installation and device update results are unavailable. The repository's Android builder requires JDK 21 and Android SDK build-tools 36 on a compatible host. This Windows host exposed JDK 17 and no Android SDK, Gradle installation, Android emulator, or running Docker engine. Device acceptance requires an Android emulator or device and a physical iPhone.

Staging acceptance requires an authorized staging host, verified HTTPS school domains and access to its PostgreSQL and Redis services, restricted database roles, app fixtures, and persistent artifact, branding and signing storage. The existing production-style backup and restore workflow, live Redis worker rollout, and school download pages await that environment. See the current [Android developer verification schedule](https://developer.android.com/developer-verification) and [direct distribution FAQ](https://developer.android.com/developer-verification/guides/faq).

Use [deployment guidance](DEPLOYMENT_GUIDE.md) and the [readiness report](FINAL_READINESS_REPORT.md) for the remaining gates.

## Workspace lint inventory

Paths are relative to `apps/web`. Line numbers are from the final workspace run.

| File | Reported line and column |
| --- | --- |
| `src/app/(platform)/platform/roles/platform-role-management-panel.tsx` | 116:10 |
| `src/app/(platform)/platform/support-access/support-access-panel.tsx` | 100:10 |
| `src/app/(portal)/portal/hr/exports/page.tsx` | 19:11, 22:11, 25:11, 29:13 |
| `src/app/(portal)/portal/settings/mobile-app/page.tsx` | 31:9 |
| `src/app/(portal)/portal/settings/mobile/page.tsx` | 32:7 |
| `src/app/(portal)/settings/access/overrides/permission-override-panel.tsx` | 102:7, 129:10 |
| `src/app/(portal)/settings/access/reviews/access-review-panel.tsx` | 101:10 |
| `src/app/(portal)/settings/access/role-management-panel.tsx` | 161:10 |
| `src/app/dev/ui/themes/theme-preview.tsx` | 48:19 |
| `src/components/cms/SchoolCmsPortalClient.tsx` | 429:13 |
| `src/features/automation/AutomationPortalSections.tsx` | 153:10 |
| `src/features/automation/WorkflowCanvas.tsx` | 183:19 |
| `src/features/calendar/SchoolCalendar.tsx` | 86:19 |
| `src/features/communication/CommunicationPortalSections.tsx` | 109:10 |
| `src/features/global-search/GlobalSearchDialog.tsx` | 47:7, 57:7, 249:21 |
| `src/features/hrms/components/CardsCertificatesImportReports.tsx` | 182:11, 183:11 |
| `src/features/hrms/components/EmployeeTable.tsx` | 78:13 |
| `src/features/library/LibraryPortalSections.tsx` | 217:10 |
| `src/features/notifications/NotificationCenter.tsx` | 50:5, 55:12 |
| `src/features/notifications/NotificationInbox.tsx` | 39:12 |
| `src/features/operations/AssetsPortal.tsx` | 17:26 |
| `src/features/operations/FrontOfficePortal.tsx` | 18:26 |
| `src/features/operations/HostelPortalSections.tsx` | 56:26 |
| `src/features/operations/InventoryPortalSections.tsx` | 56:26 |
| `src/features/operations/ProcurementPortal.tsx` | 53:26 |
| `src/features/operations/TransportPortalSections.tsx` | 58:26, 164:97 |
| `src/features/self-service/EmployeeDocumentsPanel.tsx` | 34:10 |
| `src/features/self-service/EmployeeLeavePanel.tsx` | 38:10 |
| `src/features/self-service/EmployeeTasksPanel.tsx` | 34:10 |
| `src/features/self-service/ParentAttendancePanel.tsx` | 41:5 |
| `src/features/self-service/ParentDocumentsPanel.tsx` | 31:5, 115:10 |
| `src/features/self-service/ParentFinanceCenter.tsx` | 66:7, 72:7, 99:5, 113:7 |
| `src/features/self-service/ParentHomeworkPanel.tsx` | 32:5 |
| `src/features/self-service/ParentLearningPanel.tsx` | 16:5 |
| `src/features/self-service/ParentLeavePanel.tsx` | 45:10 |
| `src/features/self-service/ParentMeetingsPanel.tsx` | 65:10 |
| `src/features/self-service/ParentResultsPanel.tsx` | 25:5 |
| `src/features/self-service/PortalLocaleProvider.tsx` | 75:43 |
| `src/features/self-service/StaffRequestInbox.tsx` | 28:10 |
| `src/features/self-service/StudentAssignmentsPanel.tsx` | 46:10 |
| `src/features/self-service/StudentDocumentsPanel.tsx` | 68:10 |
| `src/features/self-service/StudentLearningPanel.tsx` | 83:5, 102:7 |
| `src/features/self-service/StudentQuizzesPanel.tsx` | 122:46, 140:10, 158:27, 158:28, 160:7, 160:54, 230:88, 333:27 |
| `src/features/self-service/StudentTimetablePanel.tsx` | 44:5 |
| `src/features/self-service/TeacherClassroomsPanel.tsx` | 100:7 |
| `src/features/self-service/TeacherHomeworkPanel.tsx` | 108:10 |
| `src/features/self-service/TeacherLessonPlansPanel.tsx` | 96:10 |
| `src/features/self-service/TeacherMarksPanel.tsx` | 180:10 |
| `src/features/self-service/TeacherMeetingInbox.tsx` | 26:10 |
| `src/features/students/components/BulkImportWizard.tsx` | 164:13, 169:13 |
| `src/features/students/components/StudentAdmissionWizard.tsx` | 236:13 |
| `src/features/workspace/SchoolPortalLayout.tsx` | 43:5 |
