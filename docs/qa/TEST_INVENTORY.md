# Test inventory and baseline

The baseline command completed before the QA foundation changes.

- Workspace: 101 test files passed, 19 skipped; 455 tests passed, 31 skipped.
- Mobile: 6 test files passed; 20 tests passed.
- Total: 475 tests passed, 50 skipped.
- The test runner emitted a Vite config-loader warning. It did not fail the command.
- Database-backed tests are gated by dedicated test URLs and were skipped when those URLs were absent.

A skipped marker in a file is only a source-level indicator; consult actual test output for the result of a run.

| File | Framework | Test type | Environment variables | Skip markers |
| --- | --- | --- | --- | --- |
| apps/mobile/src/config/environment.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/src/features/academics/attendance-submission.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/src/features/academics/marks-validation.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/src/features/school/school-discovery.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/src/features/workspace/parent-child-query-cache.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/src/features/workspace/parent-result-summary.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/accountant-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/accountant-workspace.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/hr-phase2-calculations.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/hr-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/hr-workspace.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-api-auth-machine.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-auth-session.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-branded-startup.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-design-system-a11y.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-librarian-scanning.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-offline-sync.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-parent-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-phase5-cross-role.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-phase5-permissions.test.ts | Vitest | PERMISSION | — | None detected |
| apps/mobile/tests/mobile-phase6-departments.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-rbac-navigation-cache.test.ts | Vitest | PERMISSION | — | None detected |
| apps/mobile/tests/mobile-security-isolation.test.ts | Vitest | TENANT_ISOLATION | — | None detected |
| apps/mobile/tests/mobile-student-security.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-student-workflows.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-teacher-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-three-schools-journeys.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-ui-states.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/mobile-white-label-lock.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase01-12-role-foundation.test.ts | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase02-school-owner.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase03-school-admin.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase04-school-admin.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase05-branch-admin.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase06-principal.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase07-vice-principal.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase08-academic-coordinator.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase09-receptionist.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase10-e2e-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase10-responsive.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase10-transport-manager.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase11-driver-workspace.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase11-e2e-workflows.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/phase11-responsive.test.tsx | Vitest | UNIT | — | None detected |
| apps/mobile/tests/visual/capture-screens.test.tsx | Vitest | UNIT | ARCLIVO_CAPTURE_STAGE | None detected |
| apps/mobile/tests/visual/capture-student-phase4.test.tsx | Vitest | UNIT | ARCLIVO_CAPTURE_STAGE | None detected |
| apps/web/src/features/marketing/tests/improvement-phase2-engines.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/improvement-phase2-ui.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/improvement-phase3-ui.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/marketing-homepage.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/marketing-phase2-pages.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/marketing-phase3-pages.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/marketing/tests/sitemap-paths.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/mobile-app-management/android-download.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/mobile-app-management/installation-poster.test.ts | Vitest | UNIT | MOBILE_POSTER_FIXTURE_DIR | None detected |
| apps/web/src/features/mobile-app-management/phase2-distribution.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/operations/HostelWardenWorkspace.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/platform/school-provisioning-wizard.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/sales/partner-return-path.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/EmployeeSelfServiceService.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/EmployeeTasksPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/LibrarianPortalPhase2.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/LibrarianPortalV2.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentAttendancePanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentDocumentsPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentFinanceCenter.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentLearningPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentMeetingsPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentMeetingsService.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ParentPortalV2.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/PersonalProfileService.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/ServiceRequestsPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/StudentDocumentsPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/StudentLearningPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/StudentPortalV2.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/TeacherClassroomsPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/TeacherHomeworkPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/TeacherLessonPlansPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/TeacherMarksPanel.test.tsx | Vitest | UNIT | — | None detected |
| apps/web/src/features/self-service/TeacherWorkspaceNavigation.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/features/teacher-portal/TeacherPortalV1.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/lms/lms-auth.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/marketing-phase3-server.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/platform-status.service.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/sales-partner-quick-lead.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/sales-partner-support.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/sales-workspace.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/marketing/website-audit.service.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/mobile/mobile-core.service.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/platform/backup-readiness.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/platform/company-reconciliation-parser.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/platform/support-api-response.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/authorization-contract.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/bug-workflow.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/change-selection.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/failure-classification.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/metrics.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/profile-registry.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/sanitization.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/control-center/schedule-registry.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/qa/visual/qa-visual.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/school/school-billing-gateway.service.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/school/website-entitlements.test.ts | Vitest | UNIT | — | None detected |
| apps/web/src/server/white-label/mobile-apps.service.test.ts | Vitest | UNIT | MOBILE_ASSET_ROOT, REDIS_URL, STORAGE_ROOT | None detected |
| packages/academics/tests/academics-core.test.ts | Vitest | UNIT | — | None detected |
| packages/analytics/tests/analytics.test.ts | Vitest | UNIT | — | None detected |
| packages/api-client/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/app-generator/src/releases/release-policy.test.ts | Vitest | UNIT | — | None detected |
| packages/app-generator/src/white-label-phase1.test.ts | Vitest | UNIT | MOBILE_ASSET_ROOT, STORAGE_ROOT | None detected |
| packages/app-generator/src/white-label-phase2.test.ts | Vitest | UNIT | — | None detected |
| packages/attendance/tests/attendance-and-leave-core.test.ts | Vitest | UNIT | — | None detected |
| packages/auth/src/services/password.service.test.ts | Vitest | UNIT | — | None detected |
| packages/auth/src/validations/auth.validations.test.ts | Vitest | UNIT | — | None detected |
| packages/automation/tests/automation.test.ts | Vitest | UNIT | — | None detected |
| packages/billing/src/billing-core.test.ts | Vitest | UNIT | — | None detected |
| packages/billing/src/billing-engine.test.ts | Vitest | UNIT | — | None detected |
| packages/billing/src/commission-foundation.test.ts | Vitest | UNIT | — | None detected |
| packages/billing/src/providers/razorpay/provider.test.ts | Vitest | UNIT | — | None detected |
| packages/billing/src/providers/razorpay/signature.test.ts | Vitest | UNIT | — | None detected |
| packages/cache/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/cms/tests/phase14-cms-and-intake.test.tsx | Vitest | UNIT | SMTP_HOST | None detected |
| packages/communication/tests/communication.test.ts | Vitest | UNIT | — | None detected |
| packages/dashboards/tests/dashboards.test.ts | Vitest | UNIT | — | None detected |
| packages/database/src/academics-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/analytics-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/attendance-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/automation-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/cms-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/communication-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/domains/domain-validation.test.ts | Vitest | UNIT | — | None detected |
| packages/database/src/examinations-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/finance-payroll-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/hrms-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/lms-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/mobile-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/operations-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/portal-dashboard-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/provisioning/school-provisioning.integration.test.ts | Vitest | INTEGRATION | PLATFORM_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/publishing-seo-isolation.test.ts | Vitest | TENANT_ISOLATION | RUN_DB_TESTS, TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/school-app-distribution-rls.test.ts | Vitest | UNIT | DISTRIBUTION_TEST_FIXTURE_DATABASE_URL, DISTRIBUTION_TEST_RUNTIME_DATABASE_URL | Skip markers present |
| packages/database/src/student-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/tenant/tenant-context.test.ts | Vitest | UNIT | — | None detected |
| packages/database/src/tenant/tenant-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/database/src/website-isolation.test.ts | Vitest | TENANT_ISOLATION | TENANT_TEST_DATABASE_URL | Skip markers present |
| packages/domains/src/hostname.test.ts | Vitest | UNIT | — | None detected |
| packages/examinations/tests/examinations.test.ts | Vitest | UNIT | — | None detected |
| packages/examinations/tests/marks-assignment-scope.test.ts | Vitest | UNIT | — | None detected |
| packages/finance/src/gateways/index.test.ts | Vitest | UNIT | — | None detected |
| packages/finance/tests/finance.test.ts | Vitest | UNIT | — | None detected |
| packages/hrms/tests/hrms-core.test.ts | Vitest | UNIT | — | None detected |
| packages/library/src/barcode/barcode.test.ts | Vitest | UNIT | — | None detected |
| packages/library/tests/library-core.test.ts | Vitest | UNIT | — | None detected |
| packages/lms/src/assignments/index.test.ts | Vitest | UNIT | — | None detected |
| packages/lms/src/lessons/index.test.ts | Vitest | UNIT | — | None detected |
| packages/lms/src/submissions/index.test.ts | Vitest | UNIT | — | None detected |
| packages/lms/tests/lms.test.ts | Vitest | UNIT | — | None detected |
| packages/notifications/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/driver-phase11.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/driver-reconciliation.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/driver-workflow.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/hostel-phase12.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/hostel-workspace.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/operations-core.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/transport-phase10-complete.test.ts | Vitest | UNIT | — | None detected |
| packages/operations/tests/transport-phase10.test.ts | Vitest | UNIT | — | None detected |
| packages/payroll/tests/payroll.test.ts | Vitest | UNIT | — | None detected |
| packages/permissions/src/engine/policy-evaluator.test.ts | Vitest | PERMISSION | — | None detected |
| packages/permissions/src/registry/school-provisioning-permissions.test.ts | Vitest | PERMISSION | — | None detected |
| packages/portal-core/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/reporting/tests/reporting.test.ts | Vitest | UNIT | — | None detected |
| packages/storage/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/students/src/guardian-access.test.ts | Vitest | UNIT | — | None detected |
| packages/students/tests/document-studio.test.ts | Vitest | UNIT | — | None detected |
| packages/students/tests/students-core.test.ts | Vitest | UNIT | — | None detected |
| packages/support/src/support.test.ts | Vitest | UNIT | — | None detected |
| packages/ui/src/components/button.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/data-display/data-table.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/feedback/toast-viewport.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/forms/form.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/layouts/app-shell.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/navigation/command-palette.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/overlays/confirmation-dialog.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/components/primitives/theme-toggle.test.tsx | Vitest | UNIT | — | None detected |
| packages/ui/src/lib/csv.test.ts | Vitest | UNIT | — | None detected |
| packages/utils/src/index.test.ts | Vitest | UNIT | — | None detected |
| packages/website-builder/src/schema.test.ts | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/editor-drag-drop-and-limits.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/editor-store-history.test.ts | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/editor-ui-inspector-and-security.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/multi-tenant-and-cache.test.ts | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/phase13-library-and-templates.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/phase14-cms-integration.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/phase15-publishing-and-seo.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/registry-and-templates.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/renderer-and-a11y.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/responsive-and-quality.test.tsx | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/schemas-and-security.test.ts | Vitest | UNIT | — | None detected |
| packages/website-builder/tests/website-portal-v2.test.tsx | Vitest | UNIT | — | None detected |
| tests/e2e/qa/application-smoke.spec.ts | Playwright | E2E | — | None detected |
| tests/e2e/qa/foundation.spec.ts | Playwright | E2E | — | None detected |
| tests/e2e/sales-executive/analytics.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/assignment-isolation.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/authentication.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/complete-workflow.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/dashboard.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/demos.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/follow-ups.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/leads.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/navigation.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/onboarding.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/permissions.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/sales-executive/prospects.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/student-documents/document-studio.e2e.ts | Custom E2E harness | E2E | CHROME_EXECUTABLE_PATH, E2E_BASE_URL | None detected |
| tests/e2e/website-designer/header-and-preview-matrix.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/website-designer/portal-and-rbac.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/website-designer/templates-and-parity.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/e2e/website-designer/visual-builder-workflow.spec.ts | CDP custom harness | E2E | — | None detected |
| tests/phase16/phase16-portal-ui.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase16/phase16-registry-and-rbac.test.ts | Vitest | PERMISSION | — | None detected |
| tests/phase16/phase16-server-flows.test.ts | Vitest | UNIT | — | None detected |
| tests/phase16/phase16-widgets-and-metrics.test.ts | Vitest | UNIT | — | None detected |
| tests/phase17/admissions-lifecycle.test.ts | Vitest | UNIT | — | None detected |
| tests/phase17/guardians-docs-cards-certs.test.ts | Vitest | UNIT | — | None detected |
| tests/phase17/security-isolation.test.ts | Vitest | TENANT_ISOLATION | — | None detected |
| tests/phase17/ui-components.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase18/employees-org-and-security.test.ts | Vitest | UNIT | — | None detected |
| tests/phase18/recruitment-contracts-compensation.test.ts | Vitest | UNIT | — | None detected |
| tests/phase18/ui-components.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase19/phase19-faculty-workload-and-rbac.test.ts | Vitest | PERMISSION | — | None detected |
| tests/phase19/phase19-structure-and-locks.test.ts | Vitest | UNIT | — | None detected |
| tests/phase19/phase19-timetable-lifecycle.test.ts | Vitest | UNIT | — | None detected |
| tests/phase19/phase19-ui-and-navigation.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase20/employee-attendance-devices-qr.test.ts | Vitest | UNIT | NODE_ENV | None detected |
| tests/phase20/finalization-export-security-isolation.test.ts | Vitest | TENANT_ISOLATION | NODE_ENV | None detected |
| tests/phase20/leave-engine-approvals-substitutes.test.ts | Vitest | UNIT | — | None detected |
| tests/phase20/student-attendance-and-percentage.test.ts | Vitest | UNIT | — | None detected |
| tests/phase20/ui-attendance-accessibility.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase21/fees-accounting-integration.test.ts | Vitest | UNIT | STORAGE_ROOT | None detected |
| tests/phase21/gateway-webhooks.test.ts | Vitest | UNIT | CASHFREE_SCHOOL_API_SECRET, CASHFREE_SCHOOL_WEBHOOK_SECRET, RAZORPAY_SCHOOL_API_SECRET, RAZORPAY_SCHOOL_WEBHOOK_SECRET, STORAGE_ROOT | None detected |
| tests/phase21/payroll-security-ui.test.tsx | Vitest | UNIT | STORAGE_ROOT | None detected |
| tests/phase22/exams-scheduling-seating.test.ts | Vitest | UNIT | FILE_STORAGE_ROOT | None detected |
| tests/phase22/marks-grading-calculations.test.ts | Vitest | UNIT | — | None detected |
| tests/phase22/results-reportcards-security-ui.test.tsx | Vitest | UNIT | FILE_STORAGE_ROOT, NODE_ENV | None detected |
| tests/phase23/assignments-rubrics-exams.test.ts | Vitest | UNIT | — | None detected |
| tests/phase23/lms-content-classroom.test.ts | Vitest | UNIT | — | None detected |
| tests/phase23/quizzes-security-ui.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase25/inbox-webhooks-outbox-ui.test.tsx | Vitest | UNIT | NODE_ENV | None detected |
| tests/phase25/providers-consent-campaigns.test.ts | Vitest | UNIT | — | None detected |
| tests/phase26/execution-security-rls-ui.test.tsx | Vitest | UNIT | — | None detected |
| tests/phase26/workflow-builder-templates.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/driver-workflow.service.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/hr-phase3-pdf-artifacts.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/phase10-transport-backend.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/phase11-driver-backend.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/phase12-hostel-backend.test.ts | Vitest | UNIT | — | None detected |
| tests/qa/phase12-hostel-permissions.test.ts | Vitest | PERMISSION | — | None detected |
| tests/qa/qa-foundation.test.ts | Vitest | UNIT | — | None detected |
| tests/security/phase30-security-release-gates.test.ts | Vitest | PERMISSION | AUTH_SESSION_SECRET, EXAM_QR_SIGNING_SECRET, NODE_ENV | None detected |
| tests/security/student-document-studio-security.test.ts | Vitest | PERMISSION | — | None detected |
| tests/security/website-portal-v2.test.ts | Vitest | PERMISSION | — | None detected |

Machine-readable copy: TEST_INVENTORY.json.
