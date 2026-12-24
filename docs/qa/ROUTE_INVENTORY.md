# App Router inventory

Generated from the current source tree. A route entry records a source file and does not claim working behavior or test coverage.

## Counts

- Total route files: 1767
- Page routes: 761
- API route handlers: 1006
- API files without statically discovered methods: 1

## Limitations

- Route discovery includes App Router page.tsx/jsx and route.ts/js files only.
- Route groups are removed, dynamic segments are normalized, and parallel route slots are excluded.
- Navigation configuration is not yet linked to routes; entries report source routes only.
- A discovered route is not evidence that the page or handler is implemented or working.

## Routes

| Kind | Methods | Route | Source | Route groups |
| --- | --- | --- | --- | --- |
| PAGE | GET | / | apps/web/src/app/(marketing)/page.tsx | (marketing) |
| PAGE | GET | /about | apps/web/src/app/(marketing)/about/page.tsx | (marketing) |
| PAGE | GET | /academy | apps/web/src/app/(marketing)/academy/page.tsx | (marketing) |
| PAGE | GET | /academy/:slug | apps/web/src/app/(marketing)/academy/[slug]/page.tsx | (marketing) |
| PAGE | GET | /accept-school-invitation | apps/web/src/app/(auth)/accept-school-invitation/page.tsx | (auth) |
| PAGE | GET | /admin | apps/web/src/app/(platform)/admin/page.tsx | (platform) |
| PAGE | GET | /admin-login | apps/web/src/app/(auth)/admin-login/page.tsx | (auth) |
| PAGE | GET | /admin/activity | apps/web/src/app/(platform)/admin/activity/page.tsx | (platform) |
| PAGE | GET | /admin/analytics | apps/web/src/app/(platform)/admin/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/analytics/infrastructure | apps/web/src/app/(platform)/admin/analytics/infrastructure/page.tsx | (platform) |
| PAGE | GET | /admin/analytics/revenue | apps/web/src/app/(platform)/admin/analytics/revenue/page.tsx | (platform) |
| PAGE | GET | /admin/analytics/school-usage | apps/web/src/app/(platform)/admin/analytics/school-usage/page.tsx | (platform) |
| PAGE | GET | /admin/analytics/subscriptions | apps/web/src/app/(platform)/admin/analytics/subscriptions/page.tsx | (platform) |
| PAGE | GET | /admin/announcements | apps/web/src/app/(platform)/admin/announcements/page.tsx | (platform) |
| PAGE | GET | /admin/automation | apps/web/src/app/(platform)/admin/automation/page.tsx | (platform) |
| PAGE | GET | /admin/automation/monitoring | apps/web/src/app/(platform)/admin/automation/monitoring/page.tsx | (platform) |
| PAGE | GET | /admin/automation/workers | apps/web/src/app/(platform)/admin/automation/workers/page.tsx | (platform) |
| PAGE | GET | /admin/billing | apps/web/src/app/(platform)/admin/billing/page.tsx | (platform) |
| PAGE | GET | /admin/billing/add-ons | apps/web/src/app/(platform)/admin/billing/add-ons/page.tsx | (platform) |
| PAGE | GET | /admin/billing/coupons | apps/web/src/app/(platform)/admin/billing/coupons/page.tsx | (platform) |
| PAGE | GET | /admin/billing/credit-notes | apps/web/src/app/(platform)/admin/billing/credit-notes/page.tsx | (platform) |
| PAGE | GET | /admin/billing/invoices | apps/web/src/app/(platform)/admin/billing/invoices/page.tsx | (platform) |
| PAGE | GET | /admin/billing/payment-links | apps/web/src/app/(platform)/admin/billing/payment-links/page.tsx | (platform) |
| PAGE | GET | /admin/billing/payments | apps/web/src/app/(platform)/admin/billing/payments/page.tsx | (platform) |
| PAGE | GET | /admin/billing/plans | apps/web/src/app/(platform)/admin/billing/plans/page.tsx | (platform) |
| PAGE | GET | /admin/billing/refunds | apps/web/src/app/(platform)/admin/billing/refunds/page.tsx | (platform) |
| PAGE | GET | /admin/billing/reports | apps/web/src/app/(platform)/admin/billing/reports/page.tsx | (platform) |
| PAGE | GET | /admin/billing/settings | apps/web/src/app/(platform)/admin/billing/settings/page.tsx | (platform) |
| PAGE | GET | /admin/billing/workflows/:operation | apps/web/src/app/(platform)/admin/billing/workflows/[operation]/page.tsx | (platform) |
| PAGE | GET | /admin/branches | apps/web/src/app/(platform)/admin/branches/page.tsx | (platform) |
| PAGE | GET | /admin/branding | apps/web/src/app/(platform)/admin/branding/page.tsx | (platform) |
| PAGE | GET | /admin/commissions | apps/web/src/app/(platform)/admin/commissions/page.tsx | (platform) |
| PAGE | GET | /admin/commissions/disputes | apps/web/src/app/(platform)/admin/commissions/disputes/page.tsx | (platform) |
| PAGE | GET | /admin/communication | apps/web/src/app/(platform)/admin/communication/page.tsx | (platform) |
| PAGE | GET | /admin/create/:kind | apps/web/src/app/(platform)/admin/create/[kind]/page.tsx | (platform) |
| PAGE | GET | /admin/domains | apps/web/src/app/(platform)/admin/domains/page.tsx | (platform) |
| PAGE | GET | /admin/domains/:domainId | apps/web/src/app/(platform)/admin/domains/[domainId]/page.tsx | (platform) |
| PAGE | GET | /admin/feedback | apps/web/src/app/(platform)/admin/feedback/page.tsx | (platform) |
| PAGE | GET | /admin/finance | apps/web/src/app/(platform)/admin/finance/page.tsx | (platform) |
| PAGE | GET | /admin/finance/accounts | apps/web/src/app/(platform)/admin/finance/accounts/page.tsx | (platform) |
| PAGE | GET | /admin/finance/analytics | apps/web/src/app/(platform)/admin/finance/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/finance/audit | apps/web/src/app/(platform)/admin/finance/audit/page.tsx | (platform) |
| PAGE | GET | /admin/finance/balance-sheet | apps/web/src/app/(platform)/admin/finance/balance-sheet/page.tsx | (platform) |
| PAGE | GET | /admin/finance/budgets | apps/web/src/app/(platform)/admin/finance/budgets/page.tsx | (platform) |
| PAGE | GET | /admin/finance/calendar | apps/web/src/app/(platform)/admin/finance/calendar/page.tsx | (platform) |
| PAGE | GET | /admin/finance/cash-flow | apps/web/src/app/(platform)/admin/finance/cash-flow/page.tsx | (platform) |
| PAGE | GET | /admin/finance/commissions | apps/web/src/app/(platform)/admin/finance/commissions/page.tsx | (platform) |
| PAGE | GET | /admin/finance/employees | apps/web/src/app/(platform)/admin/finance/employees/page.tsx | (platform) |
| PAGE | GET | /admin/finance/expenses | apps/web/src/app/(platform)/admin/finance/expenses/page.tsx | (platform) |
| PAGE | GET | /admin/finance/forecast | apps/web/src/app/(platform)/admin/finance/forecast/page.tsx | (platform) |
| PAGE | GET | /admin/finance/income | apps/web/src/app/(platform)/admin/finance/income/page.tsx | (platform) |
| PAGE | GET | /admin/finance/payables | apps/web/src/app/(platform)/admin/finance/payables/page.tsx | (platform) |
| PAGE | GET | /admin/finance/periods | apps/web/src/app/(platform)/admin/finance/periods/page.tsx | (platform) |
| PAGE | GET | /admin/finance/profit-loss | apps/web/src/app/(platform)/admin/finance/profit-loss/page.tsx | (platform) |
| PAGE | GET | /admin/finance/receivables | apps/web/src/app/(platform)/admin/finance/receivables/page.tsx | (platform) |
| PAGE | GET | /admin/finance/reconciliation | apps/web/src/app/(platform)/admin/finance/reconciliation/page.tsx | (platform) |
| PAGE | GET | /admin/finance/reconciliation/:statementId | apps/web/src/app/(platform)/admin/finance/reconciliation/[statementId]/page.tsx | (platform) |
| PAGE | GET | /admin/finance/recurring | apps/web/src/app/(platform)/admin/finance/recurring/page.tsx | (platform) |
| PAGE | GET | /admin/finance/reports | apps/web/src/app/(platform)/admin/finance/reports/page.tsx | (platform) |
| PAGE | GET | /admin/finance/revenue | apps/web/src/app/(platform)/admin/finance/revenue/page.tsx | (platform) |
| PAGE | GET | /admin/finance/salaries | apps/web/src/app/(platform)/admin/finance/salaries/page.tsx | (platform) |
| PAGE | GET | /admin/finance/schools | apps/web/src/app/(platform)/admin/finance/schools/page.tsx | (platform) |
| PAGE | GET | /admin/finance/tax | apps/web/src/app/(platform)/admin/finance/tax/page.tsx | (platform) |
| PAGE | GET | /admin/finance/taxes | apps/web/src/app/(platform)/admin/finance/taxes/page.tsx | (platform) |
| PAGE | GET | /admin/finance/transactions | apps/web/src/app/(platform)/admin/finance/transactions/page.tsx | (platform) |
| PAGE | GET | /admin/finance/vendors | apps/web/src/app/(platform)/admin/finance/vendors/page.tsx | (platform) |
| PAGE | GET | /admin/maintenance | apps/web/src/app/(platform)/admin/maintenance/page.tsx | (platform) |
| PAGE | GET | /admin/marketing/content | apps/web/src/app/(platform)/admin/marketing/content/page.tsx | (platform) |
| PAGE | GET | /admin/mobile | apps/web/src/app/(platform)/admin/mobile/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps | apps/web/src/app/(platform)/admin/mobile-apps/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/analytics | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/android | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/android/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/branding | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/branding/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/builds | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/builds/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/distribution | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/distribution/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/download-links | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/download-links/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/features | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/features/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/iphone | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/iphone/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/posters | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/posters/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/preview | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/preview/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/release-history | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/release-history/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/settings | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/settings/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/:schoolAppId/updates | apps/web/src/app/(platform)/admin/mobile-apps/[schoolAppId]/updates/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/analytics | apps/web/src/app/(platform)/admin/mobile-apps/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/build-logs | apps/web/src/app/(platform)/admin/mobile-apps/build-logs/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/build-queue | apps/web/src/app/(platform)/admin/mobile-apps/build-queue/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/bulk-updates | apps/web/src/app/(platform)/admin/mobile-apps/bulk-updates/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/distribution-settings | apps/web/src/app/(platform)/admin/mobile-apps/distribution-settings/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/new | apps/web/src/app/(platform)/admin/mobile-apps/new/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/posters | apps/web/src/app/(platform)/admin/mobile-apps/posters/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/releases | apps/web/src/app/(platform)/admin/mobile-apps/releases/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/releases/:releaseId | apps/web/src/app/(platform)/admin/mobile-apps/releases/[releaseId]/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/releases/new | apps/web/src/app/(platform)/admin/mobile-apps/releases/new/page.tsx | (platform) |
| PAGE | GET | /admin/mobile-apps/settings | apps/web/src/app/(platform)/admin/mobile-apps/settings/page.tsx | (platform) |
| PAGE | GET | /admin/notifications | apps/web/src/app/(platform)/admin/notifications/page.tsx | (platform) |
| PAGE | GET | /admin/operations | apps/web/src/app/(platform)/admin/operations/page.tsx | (platform) |
| PAGE | GET | /admin/payouts/batches | apps/web/src/app/(platform)/admin/payouts/batches/page.tsx | (platform) |
| PAGE | GET | /admin/profile | apps/web/src/app/(platform)/admin/profile/page.tsx | (platform) |
| PAGE | GET | /admin/qa | apps/web/src/app/(platform)/admin/qa/page.tsx | (platform) |
| PAGE | GET | /admin/qa/:section | apps/web/src/app/(platform)/admin/qa/[section]/page.tsx | (platform) |
| PAGE | GET | /admin/readiness | apps/web/src/app/(platform)/admin/readiness/page.tsx | (platform) |
| PAGE | GET | /admin/sales | apps/web/src/app/(platform)/admin/sales/page.tsx | (platform) |
| PAGE | GET | /admin/sales/analytics | apps/web/src/app/(platform)/admin/sales/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/sales/demos | apps/web/src/app/(platform)/admin/sales/demos/page.tsx | (platform) |
| PAGE | GET | /admin/sales/demos/:id | apps/web/src/app/(platform)/admin/sales/demos/[id]/page.tsx | (platform) |
| PAGE | GET | /admin/sales/follow-ups | apps/web/src/app/(platform)/admin/sales/follow-ups/page.tsx | (platform) |
| PAGE | GET | /admin/sales/leads | apps/web/src/app/(platform)/admin/sales/leads/page.tsx | (platform) |
| PAGE | GET | /admin/sales/leads/:id | apps/web/src/app/(platform)/admin/sales/leads/[id]/page.tsx | (platform) |
| PAGE | GET | /admin/sales/onboarding | apps/web/src/app/(platform)/admin/sales/onboarding/page.tsx | (platform) |
| PAGE | GET | /admin/sales/onboarding/:id | apps/web/src/app/(platform)/admin/sales/onboarding/[id]/page.tsx | (platform) |
| PAGE | GET | /admin/sales/partners | apps/web/src/app/(platform)/admin/sales/partners/page.tsx | (platform) |
| PAGE | GET | /admin/sales/partners/applications | apps/web/src/app/(platform)/admin/sales/partners/applications/page.tsx | (platform) |
| PAGE | GET | /admin/sales/partners/support | apps/web/src/app/(platform)/admin/sales/partners/support/page.tsx | (platform) |
| PAGE | GET | /admin/sales/partners/targets | apps/web/src/app/(platform)/admin/sales/partners/targets/page.tsx | (platform) |
| PAGE | GET | /admin/sales/prospects | apps/web/src/app/(platform)/admin/sales/prospects/page.tsx | (platform) |
| PAGE | GET | /admin/sales/prospects/:id | apps/web/src/app/(platform)/admin/sales/prospects/[id]/page.tsx | (platform) |
| PAGE | GET | /admin/schools | apps/web/src/app/(platform)/admin/schools/page.tsx | (platform) |
| PAGE | GET | /admin/schools/:schoolId | apps/web/src/app/(platform)/admin/schools/[schoolId]/page.tsx | (platform) |
| PAGE | GET | /admin/schools/:schoolId/:section | apps/web/src/app/(platform)/admin/schools/[schoolId]/[section]/page.tsx | (platform) |
| PAGE | GET | /admin/schools/administrators | apps/web/src/app/(platform)/admin/schools/administrators/page.tsx | (platform) |
| PAGE | GET | /admin/schools/demo | apps/web/src/app/(platform)/admin/schools/demo/page.tsx | (platform) |
| PAGE | GET | /admin/schools/new | apps/web/src/app/(platform)/admin/schools/new/page.tsx | (platform) |
| PAGE | GET | /admin/schools/onboarding | apps/web/src/app/(platform)/admin/schools/onboarding/page.tsx | (platform) |
| PAGE | GET | /admin/schools/overview | apps/web/src/app/(platform)/admin/schools/overview/page.tsx | (platform) |
| PAGE | GET | /admin/schools/owners | apps/web/src/app/(platform)/admin/schools/owners/page.tsx | (platform) |
| PAGE | GET | /admin/schools/reports | apps/web/src/app/(platform)/admin/schools/reports/page.tsx | (platform) |
| PAGE | GET | /admin/schools/review | apps/web/src/app/(platform)/admin/schools/review/page.tsx | (platform) |
| PAGE | GET | /admin/settings | apps/web/src/app/(platform)/admin/settings/page.tsx | (platform) |
| PAGE | GET | /admin/settings/company | apps/web/src/app/(platform)/admin/settings/company/page.tsx | (platform) |
| PAGE | GET | /admin/settings/login-activity | apps/web/src/app/(platform)/admin/settings/login-activity/page.tsx | (platform) |
| PAGE | GET | /admin/settings/master | apps/web/src/app/(platform)/admin/settings/master/page.tsx | (platform) |
| PAGE | GET | /admin/subscriptions | apps/web/src/app/(platform)/admin/subscriptions/page.tsx | (platform) |
| PAGE | GET | /admin/support | apps/web/src/app/(platform)/admin/support/page.tsx | (platform) |
| PAGE | GET | /admin/support/complaints | apps/web/src/app/(platform)/admin/support/complaints/page.tsx | (platform) |
| PAGE | GET | /admin/support/inbox | apps/web/src/app/(platform)/admin/support/inbox/page.tsx | (platform) |
| PAGE | GET | /admin/support/incidents | apps/web/src/app/(platform)/admin/support/incidents/page.tsx | (platform) |
| PAGE | GET | /admin/support/knowledge-base | apps/web/src/app/(platform)/admin/support/knowledge-base/page.tsx | (platform) |
| PAGE | GET | /admin/support/my-workspace | apps/web/src/app/(platform)/admin/support/my-workspace/page.tsx | (platform) |
| PAGE | GET | /admin/support/partners | apps/web/src/app/(platform)/admin/support/partners/page.tsx | (platform) |
| PAGE | GET | /admin/support/schools | apps/web/src/app/(platform)/admin/support/schools/page.tsx | (platform) |
| PAGE | GET | /admin/support/settings | apps/web/src/app/(platform)/admin/support/settings/page.tsx | (platform) |
| PAGE | GET | /admin/support/tickets | apps/web/src/app/(platform)/admin/support/tickets/page.tsx | (platform) |
| PAGE | GET | /admin/support/tickets/:ticketId | apps/web/src/app/(platform)/admin/support/tickets/[ticketId]/page.tsx | (platform) |
| PAGE | GET | /admin/system | apps/web/src/app/(platform)/admin/system/page.tsx | (platform) |
| PAGE | GET | /admin/system/:section | apps/web/src/app/(platform)/admin/system/[section]/page.tsx | (platform) |
| PAGE | GET | /admin/websites | apps/web/src/app/(platform)/admin/websites/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId | apps/web/src/app/(platform)/admin/websites/[websiteId]/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/analytics | apps/web/src/app/(platform)/admin/websites/[websiteId]/analytics/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/approvals | apps/web/src/app/(platform)/admin/websites/[websiteId]/approvals/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/builder | apps/web/src/app/(platform)/admin/websites/[websiteId]/builder/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/builder/:pageId | apps/web/src/app/(platform)/admin/websites/[websiteId]/builder/[pageId]/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/cms | apps/web/src/app/(platform)/admin/websites/[websiteId]/cms/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/configuration | apps/web/src/app/(platform)/admin/websites/[websiteId]/configuration/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/content | apps/web/src/app/(platform)/admin/websites/[websiteId]/content/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/media | apps/web/src/app/(platform)/admin/websites/[websiteId]/media/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/pages | apps/web/src/app/(platform)/admin/websites/[websiteId]/pages/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/preview | apps/web/src/app/(platform)/admin/websites/[websiteId]/preview/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/publishing | apps/web/src/app/(platform)/admin/websites/[websiteId]/publishing/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/seo | apps/web/src/app/(platform)/admin/websites/[websiteId]/seo/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/versions | apps/web/src/app/(platform)/admin/websites/[websiteId]/versions/page.tsx | (platform) |
| PAGE | GET | /admin/websites/:websiteId/versions/:releaseId | apps/web/src/app/(platform)/admin/websites/[websiteId]/versions/[releaseId]/page.tsx | (platform) |
| PAGE | GET | /admin/websites/components | apps/web/src/app/(platform)/admin/websites/components/page.tsx | (platform) |
| PAGE | GET | /admin/websites/components/:componentKey | apps/web/src/app/(platform)/admin/websites/components/[componentKey]/page.tsx | (platform) |
| PAGE | GET | /admin/websites/components/categories | apps/web/src/app/(platform)/admin/websites/components/categories/page.tsx | (platform) |
| PAGE | GET | /admin/websites/new | apps/web/src/app/(platform)/admin/websites/new/page.tsx | (platform) |
| PAGE | GET | /admin/websites/publication-history | apps/web/src/app/(platform)/admin/websites/publication-history/page.tsx | (platform) |
| PAGE | GET | /admin/websites/publication-queue | apps/web/src/app/(platform)/admin/websites/publication-queue/page.tsx | (platform) |
| PAGE | GET | /admin/websites/scheduled-publications | apps/web/src/app/(platform)/admin/websites/scheduled-publications/page.tsx | (platform) |
| PAGE | GET | /admin/websites/seo-issues | apps/web/src/app/(platform)/admin/websites/seo-issues/page.tsx | (platform) |
| PAGE | GET | /admin/websites/templates | apps/web/src/app/(platform)/admin/websites/templates/page.tsx | (platform) |
| PAGE | GET | /admin/websites/templates/:templateId | apps/web/src/app/(platform)/admin/websites/templates/[templateId]/page.tsx | (platform) |
| PAGE | GET | /admin/withdrawals | apps/web/src/app/(platform)/admin/withdrawals/page.tsx | (platform) |
| API | POST | /api/auth/branch | apps/web/src/app/api/auth/branch/route.ts | — |
| API | POST | /api/auth/discover | apps/web/src/app/api/auth/discover/route.ts | — |
| API | POST | /api/auth/login | apps/web/src/app/api/auth/login/route.ts | — |
| API | POST | /api/auth/logout | apps/web/src/app/api/auth/logout/route.ts | — |
| API | GET | /api/auth/me | apps/web/src/app/api/auth/me/route.ts | — |
| API | POST | /api/auth/password | apps/web/src/app/api/auth/password/route.ts | — |
| API | POST | /api/auth/recovery/confirm | apps/web/src/app/api/auth/recovery/confirm/route.ts | — |
| API | POST | /api/auth/recovery/request | apps/web/src/app/api/auth/recovery/request/route.ts | — |
| API | POST | /api/auth/refresh | apps/web/src/app/api/auth/refresh/route.ts | — |
| API | POST | /api/auth/school-invitation | apps/web/src/app/api/auth/school-invitation/route.ts | — |
| API | POST | /api/auth/two-factor | apps/web/src/app/api/auth/two-factor/route.ts | — |
| API | GET | /api/health | apps/web/src/app/api/health/route.ts | — |
| API | POST | /api/partner/application | apps/web/src/app/api/partner/application/route.ts | — |
| API | POST | /api/platform/billing/add-ons | apps/web/src/app/api/platform/billing/add-ons/route.ts | — |
| API | GET | /api/platform/billing/analytics | apps/web/src/app/api/platform/billing/analytics/route.ts | — |
| API | GET, PUT | /api/platform/billing/commission-policy | apps/web/src/app/api/platform/billing/commission-policy/route.ts | — |
| API | POST | /api/platform/billing/coupons | apps/web/src/app/api/platform/billing/coupons/route.ts | — |
| API | GET, POST | /api/platform/billing/invoices | apps/web/src/app/api/platform/billing/invoices/route.ts | — |
| API | POST | /api/platform/billing/invoices/:invoiceId/issue | apps/web/src/app/api/platform/billing/invoices/[invoiceId]/issue/route.ts | — |
| API | GET | /api/platform/billing/invoices/:invoiceId/pdf | apps/web/src/app/api/platform/billing/invoices/[invoiceId]/pdf/route.ts | — |
| API | POST | /api/platform/billing/invoices/void | apps/web/src/app/api/platform/billing/invoices/void/route.ts | — |
| API | POST | /api/platform/billing/manual-payments | apps/web/src/app/api/platform/billing/manual-payments/route.ts | — |
| API | POST | /api/platform/billing/manual-payments/:paymentId/approve | apps/web/src/app/api/platform/billing/manual-payments/[paymentId]/approve/route.ts | — |
| API | GET, POST | /api/platform/billing/payment-links | apps/web/src/app/api/platform/billing/payment-links/route.ts | — |
| API | POST | /api/platform/billing/payment-links/:paymentLinkId/cancel | apps/web/src/app/api/platform/billing/payment-links/[paymentLinkId]/cancel/route.ts | — |
| API | GET | /api/platform/billing/payments | apps/web/src/app/api/platform/billing/payments/route.ts | — |
| API | GET | /api/platform/billing/payments/:paymentId/receipt | apps/web/src/app/api/platform/billing/payments/[paymentId]/receipt/route.ts | — |
| API | GET, POST | /api/platform/billing/plans | apps/web/src/app/api/platform/billing/plans/route.ts | — |
| API | POST | /api/platform/billing/plans/:planId/versions | apps/web/src/app/api/platform/billing/plans/[planId]/versions/route.ts | — |
| API | GET, POST | /api/platform/billing/refunds | apps/web/src/app/api/platform/billing/refunds/route.ts | — |
| API | POST | /api/platform/billing/refunds/:refundId/approve | apps/web/src/app/api/platform/billing/refunds/[refundId]/approve/route.ts | — |
| API | POST | /api/platform/billing/refunds/settle | apps/web/src/app/api/platform/billing/refunds/settle/route.ts | — |
| API | GET | /api/platform/billing/reports/collections | apps/web/src/app/api/platform/billing/reports/collections/route.ts | — |
| API | GET, POST | /api/platform/billing/subscriptions | apps/web/src/app/api/platform/billing/subscriptions/route.ts | — |
| API | POST | /api/platform/billing/subscriptions/cancellation | apps/web/src/app/api/platform/billing/subscriptions/cancellation/route.ts | — |
| API | POST | /api/platform/billing/subscriptions/expiry | apps/web/src/app/api/platform/billing/subscriptions/expiry/route.ts | — |
| API | POST | /api/platform/billing/subscriptions/plan-preview | apps/web/src/app/api/platform/billing/subscriptions/plan-preview/route.ts | — |
| API | POST | /api/platform/billing/subscriptions/renewal | apps/web/src/app/api/platform/billing/subscriptions/renewal/route.ts | — |
| API | POST | /api/platform/billing/tax-settings | apps/web/src/app/api/platform/billing/tax-settings/route.ts | — |
| API | GET | /api/platform/branches | apps/web/src/app/api/platform/branches/route.ts | — |
| API | GET | /api/platform/dashboard | apps/web/src/app/api/platform/dashboard/route.ts | — |
| API | GET | /api/platform/domains | apps/web/src/app/api/platform/domains/route.ts | — |
| API | POST | /api/platform/finance/bonus-grants | apps/web/src/app/api/platform/finance/bonus-grants/route.ts | — |
| API | GET, POST | /api/platform/finance/bonuses | apps/web/src/app/api/platform/finance/bonuses/route.ts | — |
| API | PATCH | /api/platform/finance/bonuses/:programId | apps/web/src/app/api/platform/finance/bonuses/[programId]/route.ts | — |
| API | GET | /api/platform/finance/company | apps/web/src/app/api/platform/finance/company/route.ts | — |
| API | POST | /api/platform/finance/company-accounts | apps/web/src/app/api/platform/finance/company-accounts/route.ts | — |
| API | GET | /api/platform/finance/company-break-even | apps/web/src/app/api/platform/finance/company-break-even/route.ts | — |
| API | GET, POST | /api/platform/finance/company-budgets | apps/web/src/app/api/platform/finance/company-budgets/route.ts | — |
| API | GET, POST | /api/platform/finance/company-employees | apps/web/src/app/api/platform/finance/company-employees/route.ts | — |
| API | POST | /api/platform/finance/company-expenses/:expenseId/pay | apps/web/src/app/api/platform/finance/company-expenses/[expenseId]/pay/route.ts | — |
| API | GET, POST | /api/platform/finance/company-periods | apps/web/src/app/api/platform/finance/company-periods/route.ts | — |
| API | PATCH, POST | /api/platform/finance/company-periods/:periodId | apps/web/src/app/api/platform/finance/company-periods/[periodId]/route.ts | — |
| API | GET, POST | /api/platform/finance/company-reconciliations | apps/web/src/app/api/platform/finance/company-reconciliations/route.ts | — |
| API | GET, PATCH | /api/platform/finance/company-reconciliations/:statementId | apps/web/src/app/api/platform/finance/company-reconciliations/[statementId]/route.ts | — |
| API | GET, POST | /api/platform/finance/company-records | apps/web/src/app/api/platform/finance/company-records/route.ts | — |
| API | GET, POST | /api/platform/finance/company-recurring-expenses | apps/web/src/app/api/platform/finance/company-recurring-expenses/route.ts | — |
| API | GET, POST | /api/platform/finance/company-revenue-forecasts | apps/web/src/app/api/platform/finance/company-revenue-forecasts/route.ts | — |
| API | GET, POST | /api/platform/finance/company-tax-records | apps/web/src/app/api/platform/finance/company-tax-records/route.ts | — |
| API | PATCH | /api/platform/finance/company-tax-records/:taxRecordId | apps/web/src/app/api/platform/finance/company-tax-records/[taxRecordId]/route.ts | — |
| API | GET, POST | /api/platform/finance/company-transfers | apps/web/src/app/api/platform/finance/company-transfers/route.ts | — |
| API | GET, POST | /api/platform/finance/company-vendor-bills | apps/web/src/app/api/platform/finance/company-vendor-bills/route.ts | — |
| API | POST | /api/platform/finance/company-vendor-bills/:billId/pay | apps/web/src/app/api/platform/finance/company-vendor-bills/[billId]/pay/route.ts | — |
| API | GET, POST | /api/platform/finance/company-vendors | apps/web/src/app/api/platform/finance/company-vendors/route.ts | — |
| API | GET | /api/platform/finance/disputes | apps/web/src/app/api/platform/finance/disputes/route.ts | — |
| API | PATCH | /api/platform/finance/disputes/:disputeId | apps/web/src/app/api/platform/finance/disputes/[disputeId]/route.ts | — |
| API | GET | /api/platform/finance/payment-methods | apps/web/src/app/api/platform/finance/payment-methods/route.ts | — |
| API | PATCH | /api/platform/finance/payment-methods/:methodId | apps/web/src/app/api/platform/finance/payment-methods/[methodId]/route.ts | — |
| API | GET, POST | /api/platform/finance/payout-batches | apps/web/src/app/api/platform/finance/payout-batches/route.ts | — |
| API | PATCH | /api/platform/finance/payout-batches/:batchId | apps/web/src/app/api/platform/finance/payout-batches/[batchId]/route.ts | — |
| API | GET | /api/platform/finance/payout-batches/:batchId/instructions | apps/web/src/app/api/platform/finance/payout-batches/[batchId]/instructions/route.ts | — |
| API | PATCH | /api/platform/finance/payout-batches/:batchId/items/:itemId | apps/web/src/app/api/platform/finance/payout-batches/[batchId]/items/[itemId]/route.ts | — |
| API | GET | /api/platform/finance/reports/journal-register | apps/web/src/app/api/platform/finance/reports/journal-register/route.ts | — |
| API | GET, POST | /api/platform/finance/salaries | apps/web/src/app/api/platform/finance/salaries/route.ts | — |
| API | POST | /api/platform/finance/salaries/:payrollId/approve | apps/web/src/app/api/platform/finance/salaries/[payrollId]/approve/route.ts | — |
| API | POST | /api/platform/finance/salary-payments/:salaryPaymentId/pay | apps/web/src/app/api/platform/finance/salary-payments/[salaryPaymentId]/pay/route.ts | — |
| API | GET | /api/platform/finance/summary | apps/web/src/app/api/platform/finance/summary/route.ts | — |
| API | GET | /api/platform/finance/withdrawals | apps/web/src/app/api/platform/finance/withdrawals/route.ts | — |
| API | PATCH | /api/platform/finance/withdrawals/:withdrawalId | apps/web/src/app/api/platform/finance/withdrawals/[withdrawalId]/route.ts | — |
| API | GET | /api/platform/qa/artifacts/:artifactId | apps/web/src/app/api/platform/qa/artifacts/[artifactId]/route.ts | — |
| API | GET, POST | /api/platform/qa/bugs | apps/web/src/app/api/platform/qa/bugs/route.ts | — |
| API | PATCH | /api/platform/qa/bugs/:bugId | apps/web/src/app/api/platform/qa/bugs/[bugId]/route.ts | — |
| API | POST | /api/platform/qa/bugs/:bugId/prompt | apps/web/src/app/api/platform/qa/bugs/[bugId]/prompt/route.ts | — |
| API | POST | /api/platform/qa/bugs/:bugId/verify | apps/web/src/app/api/platform/qa/bugs/[bugId]/verify/route.ts | — |
| API | GET, POST | /api/platform/qa/code-changes | apps/web/src/app/api/platform/qa/code-changes/route.ts | — |
| API | GET | /api/platform/qa/dashboard | apps/web/src/app/api/platform/qa/dashboard/route.ts | — |
| API | GET, POST | /api/platform/qa/manual-verification | apps/web/src/app/api/platform/qa/manual-verification/route.ts | — |
| API | GET, PATCH | /api/platform/qa/notifications | apps/web/src/app/api/platform/qa/notifications/route.ts | — |
| API | POST | /api/platform/qa/notifications/:notificationId/read | apps/web/src/app/api/platform/qa/notifications/[notificationId]/read/route.ts | — |
| API | GET | /api/platform/qa/profiles | apps/web/src/app/api/platform/qa/profiles/route.ts | — |
| API | GET | /api/platform/qa/quality-trends | apps/web/src/app/api/platform/qa/quality-trends/route.ts | — |
| API | GET | /api/platform/qa/regressions | apps/web/src/app/api/platform/qa/regressions/route.ts | — |
| API | GET, POST | /api/platform/qa/releases | apps/web/src/app/api/platform/qa/releases/route.ts | — |
| API | POST | /api/platform/qa/releases/:reportId/review | apps/web/src/app/api/platform/qa/releases/[reportId]/review/route.ts | — |
| API | GET | /api/platform/qa/reports | apps/web/src/app/api/platform/qa/reports/route.ts | — |
| API | GET | /api/platform/qa/results | apps/web/src/app/api/platform/qa/results/route.ts | — |
| API | GET, POST | /api/platform/qa/runs | apps/web/src/app/api/platform/qa/runs/route.ts | — |
| API | GET | /api/platform/qa/runs/:runId | apps/web/src/app/api/platform/qa/runs/[runId]/route.ts | — |
| API | POST | /api/platform/qa/runs/:runId/cancel | apps/web/src/app/api/platform/qa/runs/[runId]/cancel/route.ts | — |
| API | GET | /api/platform/qa/runs/:runId/events | apps/web/src/app/api/platform/qa/runs/[runId]/events/route.ts | — |
| API | POST | /api/platform/qa/runs/:runId/retry | apps/web/src/app/api/platform/qa/runs/[runId]/retry/route.ts | — |
| API | GET | /api/platform/qa/runs/:runId/status | apps/web/src/app/api/platform/qa/runs/[runId]/status/route.ts | — |
| API | GET | /api/platform/qa/runs/compare | apps/web/src/app/api/platform/qa/runs/compare/route.ts | — |
| API | GET, POST | /api/platform/qa/schedules | apps/web/src/app/api/platform/qa/schedules/route.ts | — |
| API | DELETE, PATCH | /api/platform/qa/schedules/:scheduleId | apps/web/src/app/api/platform/qa/schedules/[scheduleId]/route.ts | — |
| API | POST | /api/platform/role-assignments/:assignmentId/revoke | apps/web/src/app/api/platform/role-assignments/[assignmentId]/revoke/route.ts | — |
| API | GET, POST | /api/platform/roles | apps/web/src/app/api/platform/roles/route.ts | — |
| API | GET, POST | /api/platform/schools | apps/web/src/app/api/platform/schools/route.ts | — |
| API | GET | /api/platform/schools/:schoolId | apps/web/src/app/api/platform/schools/[schoolId]/route.ts | — |
| API | POST | /api/platform/schools/:schoolId/activate | apps/web/src/app/api/platform/schools/[schoolId]/activate/route.ts | — |
| API | POST | /api/platform/schools/:schoolId/control/:action | apps/web/src/app/api/platform/schools/[schoolId]/control/[action]/route.ts | — |
| API | POST | /api/platform/schools/:schoolId/documents | apps/web/src/app/api/platform/schools/[schoolId]/documents/route.ts | — |
| API | GET, POST | /api/platform/schools/:schoolId/documents/:documentId | apps/web/src/app/api/platform/schools/[schoolId]/documents/[documentId]/route.ts | — |
| API | POST | /api/platform/schools/:schoolId/features/apply-plan | apps/web/src/app/api/platform/schools/[schoolId]/features/apply-plan/route.ts | — |
| API | PATCH | /api/platform/schools/:schoolId/profile | apps/web/src/app/api/platform/schools/[schoolId]/profile/route.ts | — |
| API | GET | /api/platform/schools/catalog | apps/web/src/app/api/platform/schools/catalog/route.ts | — |
| API | POST | /api/platform/schools/demo | apps/web/src/app/api/platform/schools/demo/route.ts | — |
| API | GET, PUT | /api/platform/schools/draft | apps/web/src/app/api/platform/schools/draft/route.ts | — |
| API | POST | /api/platform/schools/duplicates | apps/web/src/app/api/platform/schools/duplicates/route.ts | — |
| API | GET, POST | /api/platform/support-access | apps/web/src/app/api/platform/support-access/route.ts | — |
| API | POST | /api/platform/support-access/:grantId/:decision | apps/web/src/app/api/platform/support-access/[grantId]/[decision]/route.ts | — |
| API | GET | /api/platform/system/health | apps/web/src/app/api/platform/system/health/route.ts | — |
| API | GET | /api/platform/websites | apps/web/src/app/api/platform/websites/route.ts | — |
| API | GET, POST | /api/portal/access-reviews | apps/web/src/app/api/portal/access-reviews/route.ts | — |
| API | POST | /api/portal/access-reviews/:itemId | apps/web/src/app/api/portal/access-reviews/[itemId]/route.ts | — |
| API | GET, POST | /api/portal/permission-overrides | apps/web/src/app/api/portal/permission-overrides/route.ts | — |
| API | POST | /api/portal/permission-overrides/:overrideId/:decision | apps/web/src/app/api/portal/permission-overrides/[overrideId]/[decision]/route.ts | — |
| API | GET | /api/portal/permissions | apps/web/src/app/api/portal/permissions/route.ts | — |
| API | GET, POST | /api/portal/role-assignments | apps/web/src/app/api/portal/role-assignments/route.ts | — |
| API | POST | /api/portal/role-assignments/:assignmentId/revoke | apps/web/src/app/api/portal/role-assignments/[assignmentId]/revoke/route.ts | — |
| API | GET, POST | /api/portal/roles | apps/web/src/app/api/portal/roles/route.ts | — |
| API | DELETE, PATCH | /api/portal/roles/:roleId | apps/web/src/app/api/portal/roles/[roleId]/route.ts | — |
| API | GET | /api/public/status | apps/web/src/app/api/public/status/route.ts | — |
| API | GET | /api/public/website-media/:schoolId/:assetId | apps/web/src/app/api/public/website-media/[schoolId]/[assetId]/route.ts | — |
| API | GET | /api/qa/mobile-ready | apps/web/src/app/api/qa/mobile-ready/route.ts | — |
| API | GET | /api/ready | apps/web/src/app/api/ready/route.ts | — |
| API | POST | /api/v1/attendance-devices/events | apps/web/src/app/api/v1/attendance-devices/events/route.ts | — |
| API | POST | /api/v1/guardian/front-office/pickup-requests | apps/web/src/app/api/v1/guardian/front-office/pickup-requests/route.ts | — |
| API | POST | /api/v1/guardian/hostel/leave-requests | apps/web/src/app/api/v1/guardian/hostel/leave-requests/route.ts | — |
| API | GET | /api/v1/me/documents | apps/web/src/app/api/v1/me/documents/route.ts | — |
| API | GET | /api/v1/me/notifications | apps/web/src/app/api/v1/me/notifications/route.ts | — |
| API | POST | /api/v1/mobile/app-activation | apps/web/src/app/api/v1/mobile/app-activation/route.ts | — |
| API | GET | /api/v1/mobile/app-config | apps/web/src/app/api/v1/mobile/app-config/route.ts | — |
| API | GET | /api/v1/mobile/app-update | apps/web/src/app/api/v1/mobile/app-update/route.ts | — |
| API | POST | /api/v1/mobile/auth/accept-invitation | apps/web/src/app/api/v1/mobile/auth/accept-invitation/route.ts | — |
| API | POST | /api/v1/mobile/auth/login | apps/web/src/app/api/v1/mobile/auth/login/route.ts | — |
| API | POST | /api/v1/mobile/auth/logout | apps/web/src/app/api/v1/mobile/auth/logout/route.ts | — |
| API | POST | /api/v1/mobile/auth/recovery/confirm | apps/web/src/app/api/v1/mobile/auth/recovery/confirm/route.ts | — |
| API | POST | /api/v1/mobile/auth/recovery/request | apps/web/src/app/api/v1/mobile/auth/recovery/request/route.ts | — |
| API | POST | /api/v1/mobile/auth/refresh | apps/web/src/app/api/v1/mobile/auth/refresh/route.ts | — |
| API | POST | /api/v1/mobile/auth/two-factor | apps/web/src/app/api/v1/mobile/auth/two-factor/route.ts | — |
| API | GET | /api/v1/mobile/config | apps/web/src/app/api/v1/mobile/config/route.ts | — |
| API | GET | /api/v1/mobile/dashboards/:role | apps/web/src/app/api/v1/mobile/dashboards/[role]/route.ts | — |
| API | POST | /api/v1/mobile/devices/register | apps/web/src/app/api/v1/mobile/devices/register/route.ts | — |
| API | POST | /api/v1/mobile/devices/revoke | apps/web/src/app/api/v1/mobile/devices/revoke/route.ts | — |
| API | POST | /api/v1/mobile/diagnostics | apps/web/src/app/api/v1/mobile/diagnostics/route.ts | — |
| API | GET | /api/v1/mobile/me | apps/web/src/app/api/v1/mobile/me/route.ts | — |
| API | POST | /api/v1/mobile/push/register | apps/web/src/app/api/v1/mobile/push/register/route.ts | — |
| API | POST | /api/v1/mobile/push/unregister | apps/web/src/app/api/v1/mobile/push/unregister/route.ts | — |
| API | POST | /api/v1/mobile/qr/verify | apps/web/src/app/api/v1/mobile/qr/verify/route.ts | — |
| API | GET | /api/v1/mobile/student/campus | apps/web/src/app/api/v1/mobile/student/campus/route.ts | — |
| API | POST | /api/v1/mobile/student/homework/:assignmentId/upload | apps/web/src/app/api/v1/mobile/student/homework/[assignmentId]/upload/route.ts | — |
| API | POST | /api/v1/mobile/sync | apps/web/src/app/api/v1/mobile/sync/route.ts | — |
| API | GET | /api/v1/mobile/workspaces | apps/web/src/app/api/v1/mobile/workspaces/route.ts | — |
| API | GET | /api/v1/partner/bonuses | apps/web/src/app/api/v1/partner/bonuses/route.ts | — |
| API | GET | /api/v1/partner/commissions | apps/web/src/app/api/v1/partner/commissions/route.ts | — |
| API | GET | /api/v1/partner/commissions/:commissionId | apps/web/src/app/api/v1/partner/commissions/[commissionId]/route.ts | — |
| API | GET, POST | /api/v1/partner/disputes | apps/web/src/app/api/v1/partner/disputes/route.ts | — |
| API | POST | /api/v1/partner/disputes/:disputeId | apps/web/src/app/api/v1/partner/disputes/[disputeId]/route.ts | — |
| API | GET | /api/v1/partner/id-card/image | apps/web/src/app/api/v1/partner/id-card/image/route.ts | — |
| API | GET | /api/v1/partner/id-card/pdf | apps/web/src/app/api/v1/partner/id-card/pdf/route.ts | — |
| API | GET, PATCH | /api/v1/partner/notifications | apps/web/src/app/api/v1/partner/notifications/route.ts | — |
| API | GET, POST | /api/v1/partner/payment-methods | apps/web/src/app/api/v1/partner/payment-methods/route.ts | — |
| API | PATCH | /api/v1/partner/payment-methods/:methodId | apps/web/src/app/api/v1/partner/payment-methods/[methodId]/route.ts | — |
| API | GET, PATCH | /api/v1/partner/profile | apps/web/src/app/api/v1/partner/profile/route.ts | — |
| API | GET | /api/v1/partner/referrals | apps/web/src/app/api/v1/partner/referrals/route.ts | — |
| API | GET | /api/v1/partner/renewals | apps/web/src/app/api/v1/partner/renewals/route.ts | — |
| API | GET | /api/v1/partner/school-earnings | apps/web/src/app/api/v1/partner/school-earnings/route.ts | — |
| API | GET | /api/v1/partner/statements | apps/web/src/app/api/v1/partner/statements/route.ts | — |
| API | GET, POST | /api/v1/partner/support | apps/web/src/app/api/v1/partner/support/route.ts | — |
| API | GET, POST | /api/v1/partner/support/:ticketId | apps/web/src/app/api/v1/partner/support/[ticketId]/route.ts | — |
| API | GET | /api/v1/partner/targets | apps/web/src/app/api/v1/partner/targets/route.ts | — |
| API | GET | /api/v1/partner/transactions | apps/web/src/app/api/v1/partner/transactions/route.ts | — |
| API | GET | /api/v1/partner/wallet | apps/web/src/app/api/v1/partner/wallet/route.ts | — |
| API | GET, POST | /api/v1/partner/withdrawals | apps/web/src/app/api/v1/partner/withdrawals/route.ts | — |
| API | DELETE, GET | /api/v1/partner/withdrawals/:withdrawalId | apps/web/src/app/api/v1/partner/withdrawals/[withdrawalId]/route.ts | — |
| API | GET | /api/v1/partner/withdrawals/:withdrawalId/receipt | apps/web/src/app/api/v1/partner/withdrawals/[withdrawalId]/receipt/route.ts | — |
| API | POST | /api/v1/payment-webhooks/:provider/:endpointId | apps/web/src/app/api/v1/payment-webhooks/[provider]/[endpointId]/route.ts | — |
| API | DELETE, GET | /api/v1/platform/account/sessions | apps/web/src/app/api/v1/platform/account/sessions/route.ts | — |
| API | GET | /api/v1/platform/analytics | apps/web/src/app/api/v1/platform/analytics/route.ts | — |
| API | GET | /api/v1/platform/automation | apps/web/src/app/api/v1/platform/automation/route.ts | — |
| API | GET | /api/v1/platform/communication | apps/web/src/app/api/v1/platform/communication/route.ts | — |
| API | GET | /api/v1/platform/company/activity | apps/web/src/app/api/v1/platform/company/activity/route.ts | — |
| API | POST | /api/v1/platform/company/announcements | apps/web/src/app/api/v1/platform/company/announcements/route.ts | — |
| API | POST | /api/v1/platform/company/branches | apps/web/src/app/api/v1/platform/company/branches/route.ts | — |
| API | GET | /api/v1/platform/company/dashboard | apps/web/src/app/api/v1/platform/company/dashboard/route.ts | — |
| API | GET, PATCH | /api/v1/platform/company/notifications | apps/web/src/app/api/v1/platform/company/notifications/route.ts | — |
| API | POST | /api/v1/platform/company/schools/:schoolId/:operation | apps/web/src/app/api/v1/platform/company/schools/[schoolId]/[operation]/route.ts | — |
| API | GET | /api/v1/platform/company/search | apps/web/src/app/api/v1/platform/company/search/route.ts | — |
| API | PATCH | /api/v1/platform/company/settings | apps/web/src/app/api/v1/platform/company/settings/route.ts | — |
| API | PATCH | /api/v1/platform/company/two-factor | apps/web/src/app/api/v1/platform/company/two-factor/route.ts | — |
| API | POST | /api/v1/platform/domains | apps/web/src/app/api/v1/platform/domains/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/activate | apps/web/src/app/api/v1/platform/domains/[domainId]/activate/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/check-dns | apps/web/src/app/api/v1/platform/domains/[domainId]/check-dns/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/disable | apps/web/src/app/api/v1/platform/domains/[domainId]/disable/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/disconnect | apps/web/src/app/api/v1/platform/domains/[domainId]/disconnect/route.ts | — |
| API | GET | /api/v1/platform/domains/:domainId/health | apps/web/src/app/api/v1/platform/domains/[domainId]/health/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/regenerate-challenge | apps/web/src/app/api/v1/platform/domains/[domainId]/regenerate-challenge/route.ts | — |
| API | POST | /api/v1/platform/domains/:domainId/verify-ownership | apps/web/src/app/api/v1/platform/domains/[domainId]/verify-ownership/route.ts | — |
| API | GET | /api/v1/platform/domains/schools | apps/web/src/app/api/v1/platform/domains/schools/route.ts | — |
| API | POST | /api/v1/platform/incidents | apps/web/src/app/api/v1/platform/incidents/route.ts | — |
| API | GET, POST | /api/v1/platform/maintenance | apps/web/src/app/api/v1/platform/maintenance/route.ts | — |
| API | POST | /api/v1/platform/maintenance/:scheduleId/publish | apps/web/src/app/api/v1/platform/maintenance/[scheduleId]/publish/route.ts | — |
| API | POST | /api/v1/platform/maintenance/:scheduleId/status | apps/web/src/app/api/v1/platform/maintenance/[scheduleId]/status/route.ts | — |
| API | GET, POST | /api/v1/platform/marketing/articles | apps/web/src/app/api/v1/platform/marketing/articles/route.ts | — |
| API | POST | /api/v1/platform/marketing/articles/:articleId/transition | apps/web/src/app/api/v1/platform/marketing/articles/[articleId]/transition/route.ts | — |
| API | GET, PATCH | /api/v1/platform/mobile | apps/web/src/app/api/v1/platform/mobile/route.ts | — |
| API | GET, POST | /api/v1/platform/mobile-apps | apps/web/src/app/api/v1/platform/mobile-apps/route.ts | — |
| API | GET, PATCH | /api/v1/platform/mobile-apps/:schoolAppId | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/:schoolAppId/assets/:assetKind | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/assets/[assetKind]/route.ts | — |
| API | PATCH, POST | /api/v1/platform/mobile-apps/:schoolAppId/branding | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/branding/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/:schoolAppId/build-android | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/build-android/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/:schoolAppId/builds | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/builds/route.ts | — |
| API | PATCH | /api/v1/platform/mobile-apps/:schoolAppId/configuration | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/configuration/route.ts | — |
| API | PATCH | /api/v1/platform/mobile-apps/:schoolAppId/distribution | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/distribution/route.ts | — |
| API | PATCH, POST | /api/v1/platform/mobile-apps/:schoolAppId/features | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/features/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/:schoolAppId/generate-pwa | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/generate-pwa/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/:schoolAppId/print | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/print/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/:schoolAppId/publish-platforms | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/publish-platforms/route.ts | — |
| API | GET, POST | /api/v1/platform/mobile-apps/:schoolAppId/releases | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/releases/route.ts | — |
| API | GET, POST | /api/v1/platform/mobile-apps/:schoolAppId/signing | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/signing/route.ts | — |
| API | GET, PATCH | /api/v1/platform/mobile-apps/:schoolAppId/updates | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/updates/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/:schoolAppId/validate | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/validate/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/:schoolAppId/versions | apps/web/src/app/api/v1/platform/mobile-apps/[schoolAppId]/versions/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/analytics | apps/web/src/app/api/v1/platform/mobile-apps/analytics/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/builds | apps/web/src/app/api/v1/platform/mobile-apps/builds/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/builds/:buildId | apps/web/src/app/api/v1/platform/mobile-apps/builds/[buildId]/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/builds/:buildId/artifact | apps/web/src/app/api/v1/platform/mobile-apps/builds/[buildId]/artifact/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/builds/:buildId/cancel | apps/web/src/app/api/v1/platform/mobile-apps/builds/[buildId]/cancel/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/builds/:buildId/retry | apps/web/src/app/api/v1/platform/mobile-apps/builds/[buildId]/retry/route.ts | — |
| API | GET, PATCH, POST | /api/v1/platform/mobile-apps/bulk-update | apps/web/src/app/api/v1/platform/mobile-apps/bulk-update/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/distribution-settings | apps/web/src/app/api/v1/platform/mobile-apps/distribution-settings/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/releases | apps/web/src/app/api/v1/platform/mobile-apps/releases/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/releases/:releaseId | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/approve | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/approve/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/publish | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/publish/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/restore | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/restore/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/schedule | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/schedule/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/validate | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/validate/route.ts | — |
| API | POST | /api/v1/platform/mobile-apps/releases/:releaseId/withdraw | apps/web/src/app/api/v1/platform/mobile-apps/releases/[releaseId]/withdraw/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/schools | apps/web/src/app/api/v1/platform/mobile-apps/schools/route.ts | — |
| API | GET | /api/v1/platform/mobile-apps/settings | apps/web/src/app/api/v1/platform/mobile-apps/settings/route.ts | — |
| API | GET | /api/v1/platform/operations/alerts | apps/web/src/app/api/v1/platform/operations/alerts/route.ts | — |
| API | GET | /api/v1/platform/sales/analytics | apps/web/src/app/api/v1/platform/sales/analytics/route.ts | — |
| API | GET | /api/v1/platform/sales/dashboard | apps/web/src/app/api/v1/platform/sales/dashboard/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/demos | apps/web/src/app/api/v1/platform/sales/demos/route.ts | — |
| API | GET, PATCH | /api/v1/platform/sales/demos/:demoId | apps/web/src/app/api/v1/platform/sales/demos/[demoId]/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/follow-ups | apps/web/src/app/api/v1/platform/sales/follow-ups/route.ts | — |
| API | PATCH | /api/v1/platform/sales/follow-ups/:taskId | apps/web/src/app/api/v1/platform/sales/follow-ups/[taskId]/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/leads | apps/web/src/app/api/v1/platform/sales/leads/route.ts | — |
| API | GET, PATCH, POST | /api/v1/platform/sales/leads/:leadId | apps/web/src/app/api/v1/platform/sales/leads/[leadId]/route.ts | — |
| API | POST | /api/v1/platform/sales/leads/:leadId/convert | apps/web/src/app/api/v1/platform/sales/leads/[leadId]/convert/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/onboarding | apps/web/src/app/api/v1/platform/sales/onboarding/route.ts | — |
| API | GET, PATCH | /api/v1/platform/sales/onboarding/:onboardingId | apps/web/src/app/api/v1/platform/sales/onboarding/[onboardingId]/route.ts | — |
| API | GET | /api/v1/platform/sales/partner-applications | apps/web/src/app/api/v1/platform/sales/partner-applications/route.ts | — |
| API | PATCH | /api/v1/platform/sales/partner-applications/:applicationId | apps/web/src/app/api/v1/platform/sales/partner-applications/[applicationId]/route.ts | — |
| API | GET | /api/v1/platform/sales/partner-support | apps/web/src/app/api/v1/platform/sales/partner-support/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/partner-support/:ticketId | apps/web/src/app/api/v1/platform/sales/partner-support/[ticketId]/route.ts | — |
| API | GET, POST | /api/v1/platform/sales/partner-targets | apps/web/src/app/api/v1/platform/sales/partner-targets/route.ts | — |
| API | GET | /api/v1/platform/sales/partners | apps/web/src/app/api/v1/platform/sales/partners/route.ts | — |
| API | GET | /api/v1/platform/sales/prospects | apps/web/src/app/api/v1/platform/sales/prospects/route.ts | — |
| API | GET, PATCH | /api/v1/platform/sales/prospects/:prospectId | apps/web/src/app/api/v1/platform/sales/prospects/[prospectId]/route.ts | — |
| API | GET | /api/v1/platform/support/analytics | apps/web/src/app/api/v1/platform/support/analytics/route.ts | — |
| API | POST | /api/v1/platform/support/knowledge-base | apps/web/src/app/api/v1/platform/support/knowledge-base/route.ts | — |
| API | GET, POST | /api/v1/platform/support/sla-policies | apps/web/src/app/api/v1/platform/support/sla-policies/route.ts | — |
| API | GET, POST | /api/v1/platform/support/tickets | apps/web/src/app/api/v1/platform/support/tickets/route.ts | — |
| API | GET | /api/v1/platform/support/tickets/:ticketId | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/assign | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/assign/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/attachments | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/attachments/route.ts | — |
| API | GET | /api/v1/platform/support/tickets/:ticketId/attachments/:attachmentId | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/attachments/[attachmentId]/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/escalate | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/escalate/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/note | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/note/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/reply | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/reply/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/resolve | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/resolve/route.ts | — |
| API | POST | /api/v1/platform/support/tickets/:ticketId/status | apps/web/src/app/api/v1/platform/support/tickets/[ticketId]/status/route.ts | — |
| API | GET | /api/v1/platform/system | apps/web/src/app/api/v1/platform/system/route.ts | — |
| API | GET, PATCH | /api/v1/platform/system/alerts | apps/web/src/app/api/v1/platform/system/alerts/route.ts | — |
| API | GET, POST | /api/v1/platform/system/backups | apps/web/src/app/api/v1/platform/system/backups/route.ts | — |
| API | GET, PATCH | /api/v1/platform/system/errors | apps/web/src/app/api/v1/platform/system/errors/route.ts | — |
| API | GET | /api/v1/platform/system/integrations | apps/web/src/app/api/v1/platform/system/integrations/route.ts | — |
| API | GET, POST | /api/v1/platform/system/releases | apps/web/src/app/api/v1/platform/system/releases/route.ts | — |
| API | GET, POST | /api/v1/platform/system/restore | apps/web/src/app/api/v1/platform/system/restore/route.ts | — |
| API | GET, PATCH | /api/v1/platform/system/settings | apps/web/src/app/api/v1/platform/system/settings/route.ts | — |
| API | GET | /api/v1/platform/website-templates | apps/web/src/app/api/v1/platform/website-templates/route.ts | — |
| API | GET, POST | /api/v1/platform/websites | apps/web/src/app/api/v1/platform/websites/route.ts | — |
| API | GET | /api/v1/platform/websites/:id | apps/web/src/app/api/v1/platform/websites/[id]/route.ts | — |
| API | POST | /api/v1/platform/websites/:id/apply-template | apps/web/src/app/api/v1/platform/websites/[id]/apply-template/route.ts | — |
| API | GET | /api/v1/platform/websites/:id/configuration | apps/web/src/app/api/v1/platform/websites/[id]/configuration/route.ts | — |
| API | POST | /api/v1/platform/websites/:id/designer | apps/web/src/app/api/v1/platform/websites/[id]/designer/route.ts | — |
| API | PATCH | /api/v1/platform/websites/:id/layout | apps/web/src/app/api/v1/platform/websites/[id]/layout/route.ts | — |
| API | POST | /api/v1/platform/websites/:id/preview | apps/web/src/app/api/v1/platform/websites/[id]/preview/route.ts | — |
| API | POST | /api/v1/platform/websites/:id/releases | apps/web/src/app/api/v1/platform/websites/[id]/releases/route.ts | — |
| API | PATCH | /api/v1/platform/websites/:id/theme | apps/web/src/app/api/v1/platform/websites/[id]/theme/route.ts | — |
| API | GET | /api/v1/platform/websites/eligible-schools | apps/web/src/app/api/v1/platform/websites/eligible-schools/route.ts | — |
| API | GET | /api/v1/public/academy/media/*path | apps/web/src/app/api/v1/public/academy/media/[...path]/route.ts | — |
| API | GET | /api/v1/public/admit-cards/verify | apps/web/src/app/api/v1/public/admit-cards/verify/route.ts | — |
| API | POST | /api/v1/public/analytics/collect | apps/web/src/app/api/v1/public/analytics/collect/route.ts | — |
| API | POST | /api/v1/public/applications/status | apps/web/src/app/api/v1/public/applications/status/route.ts | — |
| API | GET | /api/v1/public/certificates/verify | apps/web/src/app/api/v1/public/certificates/verify/route.ts | — |
| API | GET | /api/v1/public/cms/collections | apps/web/src/app/api/v1/public/cms/collections/route.ts | — |
| API | POST | /api/v1/public/contact-inquiries | apps/web/src/app/api/v1/public/contact-inquiries/route.ts | — |
| API | POST | /api/v1/public/demo-requests | apps/web/src/app/api/v1/public/demo-requests/route.ts | — |
| API | GET | /api/v1/public/demo/status | apps/web/src/app/api/v1/public/demo/status/route.ts | — |
| API | GET | /api/v1/public/employee-id-cards/verify | apps/web/src/app/api/v1/public/employee-id-cards/verify/route.ts | — |
| API | GET | /api/v1/public/forms/:formKey | apps/web/src/app/api/v1/public/forms/[formKey]/route.ts | — |
| API | POST | /api/v1/public/forms/:formKey/submit | apps/web/src/app/api/v1/public/forms/[formKey]/submit/route.ts | — |
| API | POST | /api/v1/public/forms/:formKey/upload | apps/web/src/app/api/v1/public/forms/[formKey]/upload/route.ts | — |
| API | GET | /api/v1/public/help | apps/web/src/app/api/v1/public/help/route.ts | — |
| API | GET | /api/v1/public/help/:slug | apps/web/src/app/api/v1/public/help/[slug]/route.ts | — |
| API | POST | /api/v1/public/help/feedback | apps/web/src/app/api/v1/public/help/feedback/route.ts | — |
| API | GET | /api/v1/public/help/search | apps/web/src/app/api/v1/public/help/search/route.ts | — |
| API | GET | /api/v1/public/id-cards/verify | apps/web/src/app/api/v1/public/id-cards/verify/route.ts | — |
| API | GET | /api/v1/public/knowledge-base | apps/web/src/app/api/v1/public/knowledge-base/route.ts | — |
| API | GET | /api/v1/public/partner/:partnerId | apps/web/src/app/api/v1/public/partner/[partnerId]/route.ts | — |
| API | GET | /api/v1/public/plans | apps/web/src/app/api/v1/public/plans/route.ts | — |
| API | GET | /api/v1/public/receipts/verify | apps/web/src/app/api/v1/public/receipts/verify/route.ts | — |
| API | GET | /api/v1/public/report-cards/verify | apps/web/src/app/api/v1/public/report-cards/verify/route.ts | — |
| API | GET | /api/v1/public/resources | apps/web/src/app/api/v1/public/resources/route.ts | — |
| API | GET | /api/v1/public/resources/:slug | apps/web/src/app/api/v1/public/resources/[slug]/route.ts | — |
| API | GET | /api/v1/public/school-app | apps/web/src/app/api/v1/public/school-app/route.ts | — |
| API | GET | /api/v1/public/school-app/android/download | apps/web/src/app/api/v1/public/school-app/android/download/route.ts | — |
| API | POST | /api/v1/public/school-app/pwa-launch | apps/web/src/app/api/v1/public/school-app/pwa-launch/route.ts | — |
| API | GET | /api/v1/public/school-app/qr | apps/web/src/app/api/v1/public/school-app/qr/route.ts | — |
| API | GET | /api/v1/public/status | apps/web/src/app/api/v1/public/status/route.ts | — |
| API | GET | /api/v1/public/templates | apps/web/src/app/api/v1/public/templates/route.ts | — |
| API | GET | /api/v1/public/templates/:slug | apps/web/src/app/api/v1/public/templates/[slug]/route.ts | — |
| API | POST | /api/v1/public/tools/website-audit | apps/web/src/app/api/v1/public/tools/website-audit/route.ts | — |
| API | GET, POST | /api/v1/school/academics/calendar | apps/web/src/app/api/v1/school/academics/calendar/route.ts | — |
| API | GET, POST | /api/v1/school/academics/classes | apps/web/src/app/api/v1/school/academics/classes/route.ts | — |
| API | GET | /api/v1/school/academics/classes/:classId | apps/web/src/app/api/v1/school/academics/classes/[classId]/route.ts | — |
| API | GET, POST | /api/v1/school/academics/classrooms | apps/web/src/app/api/v1/school/academics/classrooms/route.ts | — |
| API | GET | /api/v1/school/academics/contracts | apps/web/src/app/api/v1/school/academics/contracts/route.ts | — |
| API | GET, POST | /api/v1/school/academics/curriculum | apps/web/src/app/api/v1/school/academics/curriculum/route.ts | — |
| API | GET, POST | /api/v1/school/academics/grades | apps/web/src/app/api/v1/school/academics/grades/route.ts | — |
| API | GET, POST | /api/v1/school/academics/import | apps/web/src/app/api/v1/school/academics/import/route.ts | — |
| API | GET | /api/v1/school/academics/reports | apps/web/src/app/api/v1/school/academics/reports/route.ts | — |
| API | GET, POST | /api/v1/school/academics/sections | apps/web/src/app/api/v1/school/academics/sections/route.ts | — |
| API | POST | /api/v1/school/academics/sections/allocate | apps/web/src/app/api/v1/school/academics/sections/allocate/route.ts | — |
| API | POST | /api/v1/school/academics/sessions/copy | apps/web/src/app/api/v1/school/academics/sessions/copy/route.ts | — |
| API | GET, POST | /api/v1/school/academics/subjects | apps/web/src/app/api/v1/school/academics/subjects/route.ts | — |
| API | GET, POST | /api/v1/school/academics/teachers | apps/web/src/app/api/v1/school/academics/teachers/route.ts | — |
| API | GET | /api/v1/school/academics/workload | apps/web/src/app/api/v1/school/academics/workload/route.ts | — |
| API | GET, POST | /api/v1/school/accounting/accounts | apps/web/src/app/api/v1/school/accounting/accounts/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/accounting/financial-years | apps/web/src/app/api/v1/school/accounting/financial-years/route.ts | — |
| API | GET, POST | /api/v1/school/accounting/journals | apps/web/src/app/api/v1/school/accounting/journals/route.ts | — |
| API | POST | /api/v1/school/accounting/journals/:id/post | apps/web/src/app/api/v1/school/accounting/journals/[id]/post/route.ts | — |
| API | POST | /api/v1/school/accounting/journals/:id/reverse | apps/web/src/app/api/v1/school/accounting/journals/[id]/reverse/route.ts | — |
| API | GET | /api/v1/school/accounting/ledger | apps/web/src/app/api/v1/school/accounting/ledger/route.ts | — |
| API | GET | /api/v1/school/accounting/trial-balance | apps/web/src/app/api/v1/school/accounting/trial-balance/route.ts | — |
| API | GET | /api/v1/school/activity | apps/web/src/app/api/v1/school/activity/route.ts | — |
| API | POST | /api/v1/school/admissions/:id/convert | apps/web/src/app/api/v1/school/admissions/[id]/convert/route.ts | — |
| API | GET | /api/v1/school/analytics/datasets | apps/web/src/app/api/v1/school/analytics/datasets/route.ts | — |
| API | POST | /api/v1/school/analytics/drill-down | apps/web/src/app/api/v1/school/analytics/drill-down/route.ts | — |
| API | GET | /api/v1/school/analytics/insights | apps/web/src/app/api/v1/school/analytics/insights/route.ts | — |
| API | POST | /api/v1/school/analytics/insights/:id/acknowledge | apps/web/src/app/api/v1/school/analytics/insights/[id]/acknowledge/route.ts | — |
| API | GET | /api/v1/school/analytics/metrics | apps/web/src/app/api/v1/school/analytics/metrics/route.ts | — |
| API | POST | /api/v1/school/analytics/query | apps/web/src/app/api/v1/school/analytics/query/route.ts | — |
| API | GET | /api/v1/school/analytics/reconcile | apps/web/src/app/api/v1/school/analytics/reconcile/route.ts | — |
| API | GET, POST | /api/v1/school/analytics/targets | apps/web/src/app/api/v1/school/analytics/targets/route.ts | — |
| API | GET, POST | /api/v1/school/assets | apps/web/src/app/api/v1/school/assets/route.ts | — |
| API | GET, POST | /api/v1/school/assets/assignments | apps/web/src/app/api/v1/school/assets/assignments/route.ts | — |
| API | POST | /api/v1/school/assets/assignments/:assignmentId/return | apps/web/src/app/api/v1/school/assets/assignments/[assignmentId]/return/route.ts | — |
| API | GET, POST | /api/v1/school/assets/work-orders | apps/web/src/app/api/v1/school/assets/work-orders/route.ts | — |
| API | PATCH | /api/v1/school/assets/work-orders/:workOrderId | apps/web/src/app/api/v1/school/assets/work-orders/[workOrderId]/route.ts | — |
| API | GET, POST | /api/v1/school/attendance/corrections | apps/web/src/app/api/v1/school/attendance/corrections/route.ts | — |
| API | POST | /api/v1/school/attendance/corrections/:id/decide | apps/web/src/app/api/v1/school/attendance/corrections/[id]/decide/route.ts | — |
| API | GET | /api/v1/school/attendance/dashboard | apps/web/src/app/api/v1/school/attendance/dashboard/route.ts | — |
| API | GET, POST | /api/v1/school/attendance/devices | apps/web/src/app/api/v1/school/attendance/devices/route.ts | — |
| API | GET | /api/v1/school/attendance/employees | apps/web/src/app/api/v1/school/attendance/employees/route.ts | — |
| API | POST | /api/v1/school/attendance/employees/punch | apps/web/src/app/api/v1/school/attendance/employees/punch/route.ts | — |
| API | GET | /api/v1/school/attendance/export | apps/web/src/app/api/v1/school/attendance/export/route.ts | — |
| API | POST | /api/v1/school/attendance/finalize | apps/web/src/app/api/v1/school/attendance/finalize/route.ts | — |
| API | POST | /api/v1/school/attendance/import | apps/web/src/app/api/v1/school/attendance/import/route.ts | — |
| API | POST | /api/v1/school/attendance/periods | apps/web/src/app/api/v1/school/attendance/periods/route.ts | — |
| API | POST | /api/v1/school/attendance/periods/:id/reopen | apps/web/src/app/api/v1/school/attendance/periods/[id]/reopen/route.ts | — |
| API | GET, POST | /api/v1/school/attendance/policies | apps/web/src/app/api/v1/school/attendance/policies/route.ts | — |
| API | POST | /api/v1/school/attendance/qr/session | apps/web/src/app/api/v1/school/attendance/qr/session/route.ts | — |
| API | POST | /api/v1/school/attendance/qr/verify | apps/web/src/app/api/v1/school/attendance/qr/verify/route.ts | — |
| API | POST | /api/v1/school/attendance/reconcile | apps/web/src/app/api/v1/school/attendance/reconcile/route.ts | — |
| API | GET, POST | /api/v1/school/attendance/shifts | apps/web/src/app/api/v1/school/attendance/shifts/route.ts | — |
| API | GET | /api/v1/school/attendance/students | apps/web/src/app/api/v1/school/attendance/students/route.ts | — |
| API | GET | /api/v1/school/attendance/students/:studentId/calendar | apps/web/src/app/api/v1/school/attendance/students/[studentId]/calendar/route.ts | — |
| API | POST | /api/v1/school/attendance/students/bulk | apps/web/src/app/api/v1/school/attendance/students/bulk/route.ts | — |
| API | POST | /api/v1/school/attendance/students/submit | apps/web/src/app/api/v1/school/attendance/students/submit/route.ts | — |
| API | GET | /api/v1/school/automation/analytics | apps/web/src/app/api/v1/school/automation/analytics/route.ts | — |
| API | GET | /api/v1/school/automation/approvals | apps/web/src/app/api/v1/school/automation/approvals/route.ts | — |
| API | POST | /api/v1/school/automation/approvals/:id/approve | apps/web/src/app/api/v1/school/automation/approvals/[id]/approve/route.ts | — |
| API | POST | /api/v1/school/automation/approvals/:id/reject | apps/web/src/app/api/v1/school/automation/approvals/[id]/reject/route.ts | — |
| API | GET | /api/v1/school/automation/dead-letters | apps/web/src/app/api/v1/school/automation/dead-letters/route.ts | — |
| API | GET | /api/v1/school/automation/executions | apps/web/src/app/api/v1/school/automation/executions/route.ts | — |
| API | GET | /api/v1/school/automation/executions/:id | apps/web/src/app/api/v1/school/automation/executions/[id]/route.ts | — |
| API | POST | /api/v1/school/automation/executions/:id/cancel | apps/web/src/app/api/v1/school/automation/executions/[id]/cancel/route.ts | — |
| API | POST | /api/v1/school/automation/executions/:id/retry | apps/web/src/app/api/v1/school/automation/executions/[id]/retry/route.ts | — |
| API | GET, POST | /api/v1/school/automation/identities | apps/web/src/app/api/v1/school/automation/identities/route.ts | — |
| API | GET, PATCH | /api/v1/school/automation/schedules | apps/web/src/app/api/v1/school/automation/schedules/route.ts | — |
| API | GET | /api/v1/school/automation/templates | apps/web/src/app/api/v1/school/automation/templates/route.ts | — |
| API | POST | /api/v1/school/automation/templates/:id/install | apps/web/src/app/api/v1/school/automation/templates/[id]/install/route.ts | — |
| API | GET, PATCH | /api/v1/school/automation/usage | apps/web/src/app/api/v1/school/automation/usage/route.ts | — |
| API | GET, POST | /api/v1/school/automation/variables | apps/web/src/app/api/v1/school/automation/variables/route.ts | — |
| API | GET, POST | /api/v1/school/automation/workflows | apps/web/src/app/api/v1/school/automation/workflows/route.ts | — |
| API | DELETE, GET, PATCH | /api/v1/school/automation/workflows/:id | apps/web/src/app/api/v1/school/automation/workflows/[id]/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/activate | apps/web/src/app/api/v1/school/automation/workflows/[id]/activate/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/pause | apps/web/src/app/api/v1/school/automation/workflows/[id]/pause/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/publish | apps/web/src/app/api/v1/school/automation/workflows/[id]/publish/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/run | apps/web/src/app/api/v1/school/automation/workflows/[id]/run/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/test | apps/web/src/app/api/v1/school/automation/workflows/[id]/test/route.ts | — |
| API | POST | /api/v1/school/automation/workflows/:id/validate | apps/web/src/app/api/v1/school/automation/workflows/[id]/validate/route.ts | — |
| API | POST | /api/v1/school/billing/invoices/:invoiceId/checkout | apps/web/src/app/api/v1/school/billing/invoices/[invoiceId]/checkout/route.ts | — |
| API | GET | /api/v1/school/billing/invoices/:invoiceId/pdf | apps/web/src/app/api/v1/school/billing/invoices/[invoiceId]/pdf/route.ts | — |
| API | POST | /api/v1/school/billing/invoices/checkout/verify | apps/web/src/app/api/v1/school/billing/invoices/checkout/verify/route.ts | — |
| API | GET | /api/v1/school/billing/overview | apps/web/src/app/api/v1/school/billing/overview/route.ts | — |
| API | PUT | /api/v1/school/billing/profile | apps/web/src/app/api/v1/school/billing/profile/route.ts | — |
| API | POST | /api/v1/school/billing/usage/:reservationId/resolve | apps/web/src/app/api/v1/school/billing/usage/[reservationId]/resolve/route.ts | — |
| API | POST | /api/v1/school/billing/usage/reserve | apps/web/src/app/api/v1/school/billing/usage/reserve/route.ts | — |
| API | GET | /api/v1/school/branding/logo | apps/web/src/app/api/v1/school/branding/logo/route.ts | — |
| API | GET | /api/v1/school/calendar | apps/web/src/app/api/v1/school/calendar/route.ts | — |
| API | GET | /api/v1/school/cms/admission-applications | apps/web/src/app/api/v1/school/cms/admission-applications/route.ts | — |
| API | GET | /api/v1/school/cms/admission-applications/:id | apps/web/src/app/api/v1/school/cms/admission-applications/[id]/route.ts | — |
| API | POST | /api/v1/school/cms/admission-applications/:id/review | apps/web/src/app/api/v1/school/cms/admission-applications/[id]/review/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/cms/admission-enquiries | apps/web/src/app/api/v1/school/cms/admission-enquiries/route.ts | — |
| API | GET, POST | /api/v1/school/cms/admission-forms | apps/web/src/app/api/v1/school/cms/admission-forms/route.ts | — |
| API | GET, POST | /api/v1/school/cms/admission-settings | apps/web/src/app/api/v1/school/cms/admission-settings/route.ts | — |
| API | GET, POST | /api/v1/school/cms/calendar | apps/web/src/app/api/v1/school/cms/calendar/route.ts | — |
| API | GET | /api/v1/school/cms/career-applications | apps/web/src/app/api/v1/school/cms/career-applications/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/cms/contact-enquiries | apps/web/src/app/api/v1/school/cms/contact-enquiries/route.ts | — |
| API | POST | /api/v1/school/cms/content/:id/approve | apps/web/src/app/api/v1/school/cms/content/[id]/approve/route.ts | — |
| API | POST | /api/v1/school/cms/content/:id/request-changes | apps/web/src/app/api/v1/school/cms/content/[id]/request-changes/route.ts | — |
| API | GET, POST | /api/v1/school/cms/content/:id/revisions | apps/web/src/app/api/v1/school/cms/content/[id]/revisions/route.ts | — |
| API | POST | /api/v1/school/cms/content/:id/submit-review | apps/web/src/app/api/v1/school/cms/content/[id]/submit-review/route.ts | — |
| API | GET | /api/v1/school/cms/content/export | apps/web/src/app/api/v1/school/cms/content/export/route.ts | — |
| API | GET | /api/v1/school/cms/dashboard | apps/web/src/app/api/v1/school/cms/dashboard/route.ts | — |
| API | GET | /api/v1/school/cms/documents/:assetId | apps/web/src/app/api/v1/school/cms/documents/[assetId]/route.ts | — |
| API | GET, POST | /api/v1/school/cms/events | apps/web/src/app/api/v1/school/cms/events/route.ts | — |
| API | GET, POST | /api/v1/school/cms/gallery/albums | apps/web/src/app/api/v1/school/cms/gallery/albums/route.ts | — |
| API | GET, POST | /api/v1/school/cms/media-consents | apps/web/src/app/api/v1/school/cms/media-consents/route.ts | — |
| API | GET, POST | /api/v1/school/cms/modules/:moduleKey | apps/web/src/app/api/v1/school/cms/modules/[moduleKey]/route.ts | — |
| API | GET, POST | /api/v1/school/cms/notices | apps/web/src/app/api/v1/school/cms/notices/route.ts | — |
| API | PATCH | /api/v1/school/cms/notices/:id | apps/web/src/app/api/v1/school/cms/notices/[id]/route.ts | — |
| API | UNRESOLVED | /api/v1/school/cms/pages | apps/web/src/app/api/v1/school/cms/pages/route.ts | — |
| API | PATCH | /api/v1/school/cms/pages/:id | apps/web/src/app/api/v1/school/cms/pages/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/cms/profiles | apps/web/src/app/api/v1/school/cms/profiles/route.ts | — |
| API | GET, POST | /api/v1/school/cms/school-profile | apps/web/src/app/api/v1/school/cms/school-profile/route.ts | — |
| API | GET | /api/v1/school/communication | apps/web/src/app/api/v1/school/communication/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/communication/announcements | apps/web/src/app/api/v1/school/communication/announcements/route.ts | — |
| API | POST | /api/v1/school/communication/audiences/preview | apps/web/src/app/api/v1/school/communication/audiences/preview/route.ts | — |
| API | POST | /api/v1/school/communication/budgets | apps/web/src/app/api/v1/school/communication/budgets/route.ts | — |
| API | GET, POST | /api/v1/school/communication/campaigns | apps/web/src/app/api/v1/school/communication/campaigns/route.ts | — |
| API | POST | /api/v1/school/communication/campaigns/:id | apps/web/src/app/api/v1/school/communication/campaigns/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/communication/consent | apps/web/src/app/api/v1/school/communication/consent/route.ts | — |
| API | GET, POST | /api/v1/school/communication/inbox | apps/web/src/app/api/v1/school/communication/inbox/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/communication/inbox/:id | apps/web/src/app/api/v1/school/communication/inbox/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/communication/logs | apps/web/src/app/api/v1/school/communication/logs/route.ts | — |
| API | POST | /api/v1/school/communication/providers/:id/test | apps/web/src/app/api/v1/school/communication/providers/[id]/test/route.ts | — |
| API | POST | /api/v1/school/communication/providers/email/connect | apps/web/src/app/api/v1/school/communication/providers/email/connect/route.ts | — |
| API | POST | /api/v1/school/communication/providers/sms/connect | apps/web/src/app/api/v1/school/communication/providers/sms/connect/route.ts | — |
| API | POST | /api/v1/school/communication/providers/whatsapp/connect | apps/web/src/app/api/v1/school/communication/providers/whatsapp/connect/route.ts | — |
| API | GET | /api/v1/school/communication/reports/export | apps/web/src/app/api/v1/school/communication/reports/export/route.ts | — |
| API | GET, PATCH | /api/v1/school/communication/settings | apps/web/src/app/api/v1/school/communication/settings/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/communication/templates | apps/web/src/app/api/v1/school/communication/templates/route.ts | — |
| API | GET | /api/v1/school/dashboard | apps/web/src/app/api/v1/school/dashboard/route.ts | — |
| API | GET | /api/v1/school/dashboard/metrics | apps/web/src/app/api/v1/school/dashboard/metrics/route.ts | — |
| API | GET, PATCH | /api/v1/school/dashboard/preferences | apps/web/src/app/api/v1/school/dashboard/preferences/route.ts | — |
| API | GET | /api/v1/school/dashboard/widgets | apps/web/src/app/api/v1/school/dashboard/widgets/route.ts | — |
| API | GET, POST | /api/v1/school/dashboards | apps/web/src/app/api/v1/school/dashboards/route.ts | — |
| API | GET, PATCH | /api/v1/school/dashboards/:id | apps/web/src/app/api/v1/school/dashboards/[id]/route.ts | — |
| API | POST | /api/v1/school/dashboards/:id/publish | apps/web/src/app/api/v1/school/dashboards/[id]/publish/route.ts | — |
| API | POST | /api/v1/school/dashboards/:id/share | apps/web/src/app/api/v1/school/dashboards/[id]/share/route.ts | — |
| API | GET, POST | /api/v1/school/dashboards/presets | apps/web/src/app/api/v1/school/dashboards/presets/route.ts | — |
| API | GET, POST | /api/v1/school/departments | apps/web/src/app/api/v1/school/departments/route.ts | — |
| API | DELETE, PATCH | /api/v1/school/departments/:id | apps/web/src/app/api/v1/school/departments/[id]/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/designations | apps/web/src/app/api/v1/school/designations/route.ts | — |
| API | GET, POST | /api/v1/school/domains | apps/web/src/app/api/v1/school/domains/route.ts | — |
| API | POST | /api/v1/school/domains/:domainId/check-dns | apps/web/src/app/api/v1/school/domains/[domainId]/check-dns/route.ts | — |
| API | POST | /api/v1/school/domains/:domainId/disconnect | apps/web/src/app/api/v1/school/domains/[domainId]/disconnect/route.ts | — |
| API | POST | /api/v1/school/domains/:domainId/regenerate | apps/web/src/app/api/v1/school/domains/[domainId]/regenerate/route.ts | — |
| API | POST | /api/v1/school/domains/:domainId/set-primary | apps/web/src/app/api/v1/school/domains/[domainId]/set-primary/route.ts | — |
| API | POST | /api/v1/school/domains/:domainId/verify | apps/web/src/app/api/v1/school/domains/[domainId]/verify/route.ts | — |
| API | GET, POST | /api/v1/school/employees | apps/web/src/app/api/v1/school/employees/route.ts | — |
| API | GET | /api/v1/school/employees/:id | apps/web/src/app/api/v1/school/employees/[id]/route.ts | — |
| API | POST | /api/v1/school/employees/:id/account | apps/web/src/app/api/v1/school/employees/[id]/account/route.ts | — |
| API | GET, POST | /api/v1/school/employees/:id/bank-details | apps/web/src/app/api/v1/school/employees/[id]/bank-details/route.ts | — |
| API | POST | /api/v1/school/employees/:id/certificates | apps/web/src/app/api/v1/school/employees/[id]/certificates/route.ts | — |
| API | POST | /api/v1/school/employees/:id/compensation | apps/web/src/app/api/v1/school/employees/[id]/compensation/route.ts | — |
| API | POST | /api/v1/school/employees/:id/contracts | apps/web/src/app/api/v1/school/employees/[id]/contracts/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/employees/:id/documents | apps/web/src/app/api/v1/school/employees/[id]/documents/route.ts | — |
| API | POST | /api/v1/school/employees/:id/id-card | apps/web/src/app/api/v1/school/employees/[id]/id-card/route.ts | — |
| API | PATCH | /api/v1/school/employees/:id/lifecycle | apps/web/src/app/api/v1/school/employees/[id]/lifecycle/route.ts | — |
| API | POST | /api/v1/school/employees/:id/performance | apps/web/src/app/api/v1/school/employees/[id]/performance/route.ts | — |
| API | POST | /api/v1/school/employees/:id/public-profile | apps/web/src/app/api/v1/school/employees/[id]/public-profile/route.ts | — |
| API | POST | /api/v1/school/employees/:id/reporting | apps/web/src/app/api/v1/school/employees/[id]/reporting/route.ts | — |
| API | POST | /api/v1/school/employees/:id/separation | apps/web/src/app/api/v1/school/employees/[id]/separation/route.ts | — |
| API | POST | /api/v1/school/employees/:id/training | apps/web/src/app/api/v1/school/employees/[id]/training/route.ts | — |
| API | POST | /api/v1/school/employees/:id/transfer | apps/web/src/app/api/v1/school/employees/[id]/transfer/route.ts | — |
| API | POST, PUT | /api/v1/school/employees/custom-fields | apps/web/src/app/api/v1/school/employees/custom-fields/route.ts | — |
| API | GET | /api/v1/school/employees/export | apps/web/src/app/api/v1/school/employees/export/route.ts | — |
| API | GET, POST | /api/v1/school/employees/import | apps/web/src/app/api/v1/school/employees/import/route.ts | — |
| API | POST | /api/v1/school/employees/import/:batchId | apps/web/src/app/api/v1/school/employees/import/[batchId]/route.ts | — |
| API | GET, POST | /api/v1/school/examinations | apps/web/src/app/api/v1/school/examinations/route.ts | — |
| API | GET, PATCH | /api/v1/school/examinations/:id | apps/web/src/app/api/v1/school/examinations/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/:id/attendance | apps/web/src/app/api/v1/school/examinations/[id]/attendance/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/generate-admit-cards | apps/web/src/app/api/v1/school/examinations/[id]/generate-admit-cards/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/generate-seating | apps/web/src/app/api/v1/school/examinations/[id]/generate-seating/route.ts | — |
| API | GET | /api/v1/school/examinations/:id/marks | apps/web/src/app/api/v1/school/examinations/[id]/marks/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/marks/bulk | apps/web/src/app/api/v1/school/examinations/[id]/marks/bulk/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/marks/import | apps/web/src/app/api/v1/school/examinations/[id]/marks/import/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/marks/submit | apps/web/src/app/api/v1/school/examinations/[id]/marks/submit/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/publish-schedule | apps/web/src/app/api/v1/school/examinations/[id]/publish-schedule/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/report-cards/generate | apps/web/src/app/api/v1/school/examinations/[id]/report-cards/generate/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/results/approve | apps/web/src/app/api/v1/school/examinations/[id]/results/approve/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/results/calculate | apps/web/src/app/api/v1/school/examinations/[id]/results/calculate/route.ts | — |
| API | DELETE, POST | /api/v1/school/examinations/:id/results/publish | apps/web/src/app/api/v1/school/examinations/[id]/results/publish/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/:id/schedule | apps/web/src/app/api/v1/school/examinations/[id]/schedule/route.ts | — |
| API | POST | /api/v1/school/examinations/:id/validate-schedule | apps/web/src/app/api/v1/school/examinations/[id]/validate-schedule/route.ts | — |
| API | GET | /api/v1/school/examinations/admit-cards/:id/pdf | apps/web/src/app/api/v1/school/examinations/admit-cards/[id]/pdf/route.ts | — |
| API | GET | /api/v1/school/examinations/analytics | apps/web/src/app/api/v1/school/examinations/analytics/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/corrections | apps/web/src/app/api/v1/school/examinations/corrections/route.ts | — |
| API | POST | /api/v1/school/examinations/corrections/:id/approve | apps/web/src/app/api/v1/school/examinations/corrections/[id]/approve/route.ts | — |
| API | POST | /api/v1/school/examinations/eligibility | apps/web/src/app/api/v1/school/examinations/eligibility/route.ts | — |
| API | POST | /api/v1/school/examinations/grace-marks | apps/web/src/app/api/v1/school/examinations/grace-marks/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/grading-scales | apps/web/src/app/api/v1/school/examinations/grading-scales/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/halls | apps/web/src/app/api/v1/school/examinations/halls/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/invigilators | apps/web/src/app/api/v1/school/examinations/invigilators/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/promotions | apps/web/src/app/api/v1/school/examinations/promotions/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/examinations/rechecking | apps/web/src/app/api/v1/school/examinations/rechecking/route.ts | — |
| API | POST | /api/v1/school/examinations/remarks | apps/web/src/app/api/v1/school/examinations/remarks/route.ts | — |
| API | GET | /api/v1/school/examinations/report-cards | apps/web/src/app/api/v1/school/examinations/report-cards/route.ts | — |
| API | GET | /api/v1/school/examinations/report-cards/:id/pdf | apps/web/src/app/api/v1/school/examinations/report-cards/[id]/pdf/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/report-cards/templates | apps/web/src/app/api/v1/school/examinations/report-cards/templates/route.ts | — |
| API | GET | /api/v1/school/examinations/reports | apps/web/src/app/api/v1/school/examinations/reports/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/supplementary | apps/web/src/app/api/v1/school/examinations/supplementary/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/terms | apps/web/src/app/api/v1/school/examinations/terms/route.ts | — |
| API | GET, POST | /api/v1/school/examinations/types | apps/web/src/app/api/v1/school/examinations/types/route.ts | — |
| API | POST | /api/v1/school/fees/assignments | apps/web/src/app/api/v1/school/fees/assignments/route.ts | — |
| API | POST | /api/v1/school/fees/invoices/generate | apps/web/src/app/api/v1/school/fees/invoices/generate/route.ts | — |
| API | GET | /api/v1/school/fees/outstanding | apps/web/src/app/api/v1/school/fees/outstanding/route.ts | — |
| API | POST | /api/v1/school/fees/payments | apps/web/src/app/api/v1/school/fees/payments/route.ts | — |
| API | POST | /api/v1/school/fees/payments/:id/reverse | apps/web/src/app/api/v1/school/fees/payments/[id]/reverse/route.ts | — |
| API | POST | /api/v1/school/fees/payments/:id/verify | apps/web/src/app/api/v1/school/fees/payments/[id]/verify/route.ts | — |
| API | GET | /api/v1/school/fees/receipts/:id/pdf | apps/web/src/app/api/v1/school/fees/receipts/[id]/pdf/route.ts | — |
| API | POST | /api/v1/school/fees/refunds | apps/web/src/app/api/v1/school/fees/refunds/route.ts | — |
| API | POST | /api/v1/school/fees/refunds/:id/approve | apps/web/src/app/api/v1/school/fees/refunds/[id]/approve/route.ts | — |
| API | GET, POST | /api/v1/school/fees/structures | apps/web/src/app/api/v1/school/fees/structures/route.ts | — |
| API | GET | /api/v1/school/fees/students/:id/ledger | apps/web/src/app/api/v1/school/fees/students/[id]/ledger/route.ts | — |
| API | POST | /api/v1/school/finance/bank-accounts | apps/web/src/app/api/v1/school/finance/bank-accounts/route.ts | — |
| API | GET | /api/v1/school/finance/budgets | apps/web/src/app/api/v1/school/finance/budgets/route.ts | — |
| API | GET | /api/v1/school/finance/dashboard | apps/web/src/app/api/v1/school/finance/dashboard/route.ts | — |
| API | GET, POST | /api/v1/school/finance/expenses | apps/web/src/app/api/v1/school/finance/expenses/route.ts | — |
| API | POST | /api/v1/school/finance/expenses/:id/approve | apps/web/src/app/api/v1/school/finance/expenses/[id]/approve/route.ts | — |
| API | POST | /api/v1/school/finance/income | apps/web/src/app/api/v1/school/finance/income/route.ts | — |
| API | GET, POST | /api/v1/school/finance/reconciliation | apps/web/src/app/api/v1/school/finance/reconciliation/route.ts | — |
| API | GET | /api/v1/school/finance/reports | apps/web/src/app/api/v1/school/finance/reports/route.ts | — |
| API | GET | /api/v1/school/front-office | apps/web/src/app/api/v1/school/front-office/route.ts | — |
| API | POST | /api/v1/school/front-office/appointments | apps/web/src/app/api/v1/school/front-office/appointments/route.ts | — |
| API | PATCH | /api/v1/school/front-office/appointments/:appointmentId | apps/web/src/app/api/v1/school/front-office/appointments/[appointmentId]/route.ts | — |
| API | POST | /api/v1/school/front-office/lost-found | apps/web/src/app/api/v1/school/front-office/lost-found/route.ts | — |
| API | POST | /api/v1/school/front-office/lost-found/:itemId/claim | apps/web/src/app/api/v1/school/front-office/lost-found/[itemId]/claim/route.ts | — |
| API | PATCH | /api/v1/school/front-office/lost-found/:itemId/decision | apps/web/src/app/api/v1/school/front-office/lost-found/[itemId]/decision/route.ts | — |
| API | PATCH | /api/v1/school/front-office/pickup-releases/:pickupId/decision | apps/web/src/app/api/v1/school/front-office/pickup-releases/[pickupId]/decision/route.ts | — |
| API | POST | /api/v1/school/front-office/pickup-releases/:pickupId/release | apps/web/src/app/api/v1/school/front-office/pickup-releases/[pickupId]/release/route.ts | — |
| API | POST | /api/v1/school/front-office/visitors | apps/web/src/app/api/v1/school/front-office/visitors/route.ts | — |
| API | PATCH | /api/v1/school/front-office/visitors/:visitorId/checkout | apps/web/src/app/api/v1/school/front-office/visitors/[visitorId]/checkout/route.ts | — |
| API | GET | /api/v1/school/guardians | apps/web/src/app/api/v1/school/guardians/route.ts | — |
| API | GET | /api/v1/school/guardians/:id | apps/web/src/app/api/v1/school/guardians/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/allocations | apps/web/src/app/api/v1/school/hostel/allocations/route.ts | — |
| API | POST | /api/v1/school/hostel/allocations/:allocationId/complete | apps/web/src/app/api/v1/school/hostel/allocations/[allocationId]/complete/route.ts | — |
| API | POST | /api/v1/school/hostel/attendance | apps/web/src/app/api/v1/school/hostel/attendance/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/gate-passes | apps/web/src/app/api/v1/school/hostel/gate-passes/route.ts | — |
| API | POST | /api/v1/school/hostel/gate-passes/:passId/release | apps/web/src/app/api/v1/school/hostel/gate-passes/[passId]/release/route.ts | — |
| API | POST | /api/v1/school/hostel/gate-passes/:passId/return | apps/web/src/app/api/v1/school/hostel/gate-passes/[passId]/return/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/hostels | apps/web/src/app/api/v1/school/hostel/hostels/route.ts | — |
| API | GET | /api/v1/school/hostel/leave-requests | apps/web/src/app/api/v1/school/hostel/leave-requests/route.ts | — |
| API | PATCH | /api/v1/school/hostel/leave-requests/:requestId/decision | apps/web/src/app/api/v1/school/hostel/leave-requests/[requestId]/decision/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/rooms | apps/web/src/app/api/v1/school/hostel/rooms/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/hostel/workspace | apps/web/src/app/api/v1/school/hostel/workspace/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/add-bed | apps/web/src/app/api/v1/school/hostel/workspace/add-bed/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/assignments | apps/web/src/app/api/v1/school/hostel/workspace/assignments/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/attendance | apps/web/src/app/api/v1/school/hostel/workspace/attendance/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/bed-status | apps/web/src/app/api/v1/school/hostel/workspace/bed-status/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/building | apps/web/src/app/api/v1/school/hostel/workspace/building/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/building-update | apps/web/src/app/api/v1/school/hostel/workspace/building-update/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/check-in | apps/web/src/app/api/v1/school/hostel/workspace/check-in/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/checkout | apps/web/src/app/api/v1/school/hostel/workspace/checkout/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/consent-request | apps/web/src/app/api/v1/school/hostel/workspace/consent-request/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/workspace/files | apps/web/src/app/api/v1/school/hostel/workspace/files/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/floor | apps/web/src/app/api/v1/school/hostel/workspace/floor/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/floor-update | apps/web/src/app/api/v1/school/hostel/workspace/floor-update/route.ts | — |
| API | GET, POST | /api/v1/school/hostel/workspace/integrations | apps/web/src/app/api/v1/school/hostel/workspace/integrations/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/room-update | apps/web/src/app/api/v1/school/hostel/workspace/room-update/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/student-card | apps/web/src/app/api/v1/school/hostel/workspace/student-card/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/transfer | apps/web/src/app/api/v1/school/hostel/workspace/transfer/route.ts | — |
| API | POST | /api/v1/school/hostel/workspace/transfer-return | apps/web/src/app/api/v1/school/hostel/workspace/transfer-return/route.ts | — |
| API | GET | /api/v1/school/hr/files/:assetId | apps/web/src/app/api/v1/school/hr/files/[assetId]/route.ts | — |
| API | GET, PATCH | /api/v1/school/hr/metadata | apps/web/src/app/api/v1/school/hr/metadata/route.ts | — |
| API | GET, PATCH | /api/v1/school/hr/onboarding | apps/web/src/app/api/v1/school/hr/onboarding/route.ts | — |
| API | GET | /api/v1/school/hr/organization-chart | apps/web/src/app/api/v1/school/hr/organization-chart/route.ts | — |
| API | GET, POST | /api/v1/school/hr/recruitment/candidates | apps/web/src/app/api/v1/school/hr/recruitment/candidates/route.ts | — |
| API | POST | /api/v1/school/hr/recruitment/candidates/:id/convert | apps/web/src/app/api/v1/school/hr/recruitment/candidates/[id]/convert/route.ts | — |
| API | POST, PUT | /api/v1/school/hr/recruitment/candidates/:id/interviews | apps/web/src/app/api/v1/school/hr/recruitment/candidates/[id]/interviews/route.ts | — |
| API | PATCH | /api/v1/school/hr/recruitment/candidates/:id/stage | apps/web/src/app/api/v1/school/hr/recruitment/candidates/[id]/stage/route.ts | — |
| API | GET, POST | /api/v1/school/hr/recruitment/dashboard | apps/web/src/app/api/v1/school/hr/recruitment/dashboard/route.ts | — |
| API | PATCH, POST | /api/v1/school/hr/recruitment/offers | apps/web/src/app/api/v1/school/hr/recruitment/offers/route.ts | — |
| API | GET, POST | /api/v1/school/hr/recruitment/requisitions | apps/web/src/app/api/v1/school/hr/recruitment/requisitions/route.ts | — |
| API | GET | /api/v1/school/hr/reports | apps/web/src/app/api/v1/school/hr/reports/route.ts | — |
| API | PATCH, POST | /api/v1/school/hr/separation/clearances/:clearanceId | apps/web/src/app/api/v1/school/hr/separation/clearances/[clearanceId]/route.ts | — |
| API | GET | /api/v1/school/inventory/balances | apps/web/src/app/api/v1/school/inventory/balances/route.ts | — |
| API | POST | /api/v1/school/inventory/batches | apps/web/src/app/api/v1/school/inventory/batches/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/issue-requests | apps/web/src/app/api/v1/school/inventory/issue-requests/route.ts | — |
| API | PATCH | /api/v1/school/inventory/issue-requests/:requestId/decision | apps/web/src/app/api/v1/school/inventory/issue-requests/[requestId]/decision/route.ts | — |
| API | POST | /api/v1/school/inventory/issue-requests/:requestId/lines/:lineId/issue | apps/web/src/app/api/v1/school/inventory/issue-requests/[requestId]/lines/[lineId]/issue/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/items | apps/web/src/app/api/v1/school/inventory/items/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/movements | apps/web/src/app/api/v1/school/inventory/movements/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/reorder-rules | apps/web/src/app/api/v1/school/inventory/reorder-rules/route.ts | — |
| API | GET | /api/v1/school/inventory/reports/expiring | apps/web/src/app/api/v1/school/inventory/reports/expiring/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/stocktakes | apps/web/src/app/api/v1/school/inventory/stocktakes/route.ts | — |
| API | PATCH | /api/v1/school/inventory/stocktakes/:stocktakeId/decision | apps/web/src/app/api/v1/school/inventory/stocktakes/[stocktakeId]/decision/route.ts | — |
| API | PATCH | /api/v1/school/inventory/stocktakes/:stocktakeId/items/:itemId/count | apps/web/src/app/api/v1/school/inventory/stocktakes/[stocktakeId]/items/[itemId]/count/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/transfers | apps/web/src/app/api/v1/school/inventory/transfers/route.ts | — |
| API | PATCH | /api/v1/school/inventory/transfers/:transferId/decision | apps/web/src/app/api/v1/school/inventory/transfers/[transferId]/decision/route.ts | — |
| API | POST | /api/v1/school/inventory/transfers/:transferId/dispatch | apps/web/src/app/api/v1/school/inventory/transfers/[transferId]/dispatch/route.ts | — |
| API | POST | /api/v1/school/inventory/transfers/:transferId/receive | apps/web/src/app/api/v1/school/inventory/transfers/[transferId]/receive/route.ts | — |
| API | GET, POST | /api/v1/school/inventory/warehouses | apps/web/src/app/api/v1/school/inventory/warehouses/route.ts | — |
| API | POST | /api/v1/school/leave/accrual | apps/web/src/app/api/v1/school/leave/accrual/route.ts | — |
| API | GET, POST | /api/v1/school/leave/applications | apps/web/src/app/api/v1/school/leave/applications/route.ts | — |
| API | POST | /api/v1/school/leave/applications/:id/decide | apps/web/src/app/api/v1/school/leave/applications/[id]/decide/route.ts | — |
| API | GET, POST | /api/v1/school/leave/balances | apps/web/src/app/api/v1/school/leave/balances/route.ts | — |
| API | GET, POST | /api/v1/school/leave/policies | apps/web/src/app/api/v1/school/leave/policies/route.ts | — |
| API | GET, POST | /api/v1/school/leave/types | apps/web/src/app/api/v1/school/leave/types/route.ts | — |
| API | GET, POST | /api/v1/school/library/acquisitions | apps/web/src/app/api/v1/school/library/acquisitions/route.ts | — |
| API | POST | /api/v1/school/library/barcodes/pdf | apps/web/src/app/api/v1/school/library/barcodes/pdf/route.ts | — |
| API | GET, POST | /api/v1/school/library/books | apps/web/src/app/api/v1/school/library/books/route.ts | — |
| API | GET, PATCH | /api/v1/school/library/books/:titleId | apps/web/src/app/api/v1/school/library/books/[titleId]/route.ts | — |
| API | GET, POST | /api/v1/school/library/categories | apps/web/src/app/api/v1/school/library/categories/route.ts | — |
| API | PATCH | /api/v1/school/library/categories/:categoryId | apps/web/src/app/api/v1/school/library/categories/[categoryId]/route.ts | — |
| API | GET, POST | /api/v1/school/library/copies | apps/web/src/app/api/v1/school/library/copies/route.ts | — |
| API | GET, PATCH | /api/v1/school/library/copies/:copyId | apps/web/src/app/api/v1/school/library/copies/[copyId]/route.ts | — |
| API | POST | /api/v1/school/library/copies/bulk | apps/web/src/app/api/v1/school/library/copies/bulk/route.ts | — |
| API | GET | /api/v1/school/library/copies/lookup | apps/web/src/app/api/v1/school/library/copies/lookup/route.ts | — |
| API | GET | /api/v1/school/library/fines | apps/web/src/app/api/v1/school/library/fines/route.ts | — |
| API | POST | /api/v1/school/library/import | apps/web/src/app/api/v1/school/library/import/route.ts | — |
| API | GET, POST | /api/v1/school/library/libraries | apps/web/src/app/api/v1/school/library/libraries/route.ts | — |
| API | GET | /api/v1/school/library/loans | apps/web/src/app/api/v1/school/library/loans/route.ts | — |
| API | POST | /api/v1/school/library/loans/:loanId/mark-lost | apps/web/src/app/api/v1/school/library/loans/[loanId]/mark-lost/route.ts | — |
| API | POST | /api/v1/school/library/loans/:loanId/renew | apps/web/src/app/api/v1/school/library/loans/[loanId]/renew/route.ts | — |
| API | POST | /api/v1/school/library/loans/:loanId/return | apps/web/src/app/api/v1/school/library/loans/[loanId]/return/route.ts | — |
| API | POST | /api/v1/school/library/loans/issue | apps/web/src/app/api/v1/school/library/loans/issue/route.ts | — |
| API | GET | /api/v1/school/library/loans/overdue | apps/web/src/app/api/v1/school/library/loans/overdue/route.ts | — |
| API | POST | /api/v1/school/library/loans/return-by-barcode | apps/web/src/app/api/v1/school/library/loans/return-by-barcode/route.ts | — |
| API | GET | /api/v1/school/library/locations | apps/web/src/app/api/v1/school/library/locations/route.ts | — |
| API | GET, POST | /api/v1/school/library/members | apps/web/src/app/api/v1/school/library/members/route.ts | — |
| API | GET | /api/v1/school/library/members/:memberId | apps/web/src/app/api/v1/school/library/members/[memberId]/route.ts | — |
| API | POST | /api/v1/school/library/members/scan | apps/web/src/app/api/v1/school/library/members/scan/route.ts | — |
| API | GET | /api/v1/school/library/overview | apps/web/src/app/api/v1/school/library/overview/route.ts | — |
| API | PUT | /api/v1/school/library/policies | apps/web/src/app/api/v1/school/library/policies/route.ts | — |
| API | GET | /api/v1/school/library/reports | apps/web/src/app/api/v1/school/library/reports/route.ts | — |
| API | GET | /api/v1/school/library/reports/export | apps/web/src/app/api/v1/school/library/reports/export/route.ts | — |
| API | GET, POST | /api/v1/school/library/reservations | apps/web/src/app/api/v1/school/library/reservations/route.ts | — |
| API | POST | /api/v1/school/library/reservations/:reservationId/cancel | apps/web/src/app/api/v1/school/library/reservations/[reservationId]/cancel/route.ts | — |
| API | GET, POST | /api/v1/school/library/stock-verification | apps/web/src/app/api/v1/school/library/stock-verification/route.ts | — |
| API | GET | /api/v1/school/lms/analytics | apps/web/src/app/api/v1/school/lms/analytics/route.ts | — |
| API | GET, POST | /api/v1/school/lms/assignments | apps/web/src/app/api/v1/school/lms/assignments/route.ts | — |
| API | POST | /api/v1/school/lms/assignments/:id | apps/web/src/app/api/v1/school/lms/assignments/[id]/route.ts | — |
| API | POST | /api/v1/school/lms/assignments/:id/publish | apps/web/src/app/api/v1/school/lms/assignments/[id]/publish/route.ts | — |
| API | POST | /api/v1/school/lms/assignments/:id/submit | apps/web/src/app/api/v1/school/lms/assignments/[id]/submit/route.ts | — |
| API | GET, POST | /api/v1/school/lms/calendar | apps/web/src/app/api/v1/school/lms/calendar/route.ts | — |
| API | GET, POST | /api/v1/school/lms/classrooms | apps/web/src/app/api/v1/school/lms/classrooms/route.ts | — |
| API | GET, POST | /api/v1/school/lms/courses | apps/web/src/app/api/v1/school/lms/courses/route.ts | — |
| API | POST | /api/v1/school/lms/courses/:id/publish | apps/web/src/app/api/v1/school/lms/courses/[id]/publish/route.ts | — |
| API | GET, POST | /api/v1/school/lms/discussions | apps/web/src/app/api/v1/school/lms/discussions/route.ts | — |
| API | POST | /api/v1/school/lms/discussions/:id/moderate | apps/web/src/app/api/v1/school/lms/discussions/[id]/moderate/route.ts | — |
| API | POST | /api/v1/school/lms/discussions/:id/reply | apps/web/src/app/api/v1/school/lms/discussions/[id]/reply/route.ts | — |
| API | GET, POST | /api/v1/school/lms/homework | apps/web/src/app/api/v1/school/lms/homework/route.ts | — |
| API | POST | /api/v1/school/lms/internal-assessments/post | apps/web/src/app/api/v1/school/lms/internal-assessments/post/route.ts | — |
| API | GET, POST | /api/v1/school/lms/lesson-plans | apps/web/src/app/api/v1/school/lms/lesson-plans/route.ts | — |
| API | POST | /api/v1/school/lms/lesson-plans/:id/review | apps/web/src/app/api/v1/school/lms/lesson-plans/[id]/review/route.ts | — |
| API | GET, POST | /api/v1/school/lms/lessons | apps/web/src/app/api/v1/school/lms/lessons/route.ts | — |
| API | POST | /api/v1/school/lms/lessons/:id/publish | apps/web/src/app/api/v1/school/lms/lessons/[id]/publish/route.ts | — |
| API | GET, POST | /api/v1/school/lms/materials | apps/web/src/app/api/v1/school/lms/materials/route.ts | — |
| API | GET | /api/v1/school/lms/materials/:id/stream | apps/web/src/app/api/v1/school/lms/materials/[id]/stream/route.ts | — |
| API | GET | /api/v1/school/lms/overview | apps/web/src/app/api/v1/school/lms/overview/route.ts | — |
| API | GET, POST | /api/v1/school/lms/question-bank | apps/web/src/app/api/v1/school/lms/question-bank/route.ts | — |
| API | POST | /api/v1/school/lms/quiz-attempts/:id/autosave | apps/web/src/app/api/v1/school/lms/quiz-attempts/[id]/autosave/route.ts | — |
| API | GET | /api/v1/school/lms/quiz-attempts/:id/result | apps/web/src/app/api/v1/school/lms/quiz-attempts/[id]/result/route.ts | — |
| API | POST | /api/v1/school/lms/quiz-attempts/:id/submit | apps/web/src/app/api/v1/school/lms/quiz-attempts/[id]/submit/route.ts | — |
| API | GET, POST | /api/v1/school/lms/quizzes | apps/web/src/app/api/v1/school/lms/quizzes/route.ts | — |
| API | POST | /api/v1/school/lms/quizzes/:id/publish | apps/web/src/app/api/v1/school/lms/quizzes/[id]/publish/route.ts | — |
| API | POST | /api/v1/school/lms/quizzes/:id/start | apps/web/src/app/api/v1/school/lms/quizzes/[id]/start/route.ts | — |
| API | GET | /api/v1/school/lms/reports/export | apps/web/src/app/api/v1/school/lms/reports/export/route.ts | — |
| API | GET, POST | /api/v1/school/lms/rubrics | apps/web/src/app/api/v1/school/lms/rubrics/route.ts | — |
| API | GET | /api/v1/school/lms/submissions | apps/web/src/app/api/v1/school/lms/submissions/route.ts | — |
| API | POST | /api/v1/school/lms/submissions/:id/grade | apps/web/src/app/api/v1/school/lms/submissions/[id]/grade/route.ts | — |
| API | GET, POST | /api/v1/school/lms/syllabus | apps/web/src/app/api/v1/school/lms/syllabus/route.ts | — |
| API | POST | /api/v1/school/lms/syllabus/progress | apps/web/src/app/api/v1/school/lms/syllabus/progress/route.ts | — |
| API | GET | /api/v1/school/mobile-app | apps/web/src/app/api/v1/school/mobile-app/route.ts | — |
| API | GET | /api/v1/school/mobile-app/analytics | apps/web/src/app/api/v1/school/mobile-app/analytics/route.ts | — |
| API | GET | /api/v1/school/mobile-app/print | apps/web/src/app/api/v1/school/mobile-app/print/route.ts | — |
| API | POST | /api/v1/school/mobile-app/request-update | apps/web/src/app/api/v1/school/mobile-app/request-update/route.ts | — |
| API | GET | /api/v1/school/modules | apps/web/src/app/api/v1/school/modules/route.ts | — |
| API | GET | /api/v1/school/navigation | apps/web/src/app/api/v1/school/navigation/route.ts | — |
| API | POST | /api/v1/school/navigation/favorites | apps/web/src/app/api/v1/school/navigation/favorites/route.ts | — |
| API | GET | /api/v1/school/notifications | apps/web/src/app/api/v1/school/notifications/route.ts | — |
| API | POST | /api/v1/school/notifications/:id/read | apps/web/src/app/api/v1/school/notifications/[id]/read/route.ts | — |
| API | GET, PATCH | /api/v1/school/notifications/preferences | apps/web/src/app/api/v1/school/notifications/preferences/route.ts | — |
| API | POST | /api/v1/school/notifications/read-all | apps/web/src/app/api/v1/school/notifications/read-all/route.ts | — |
| API | GET | /api/v1/school/notifications/stream | apps/web/src/app/api/v1/school/notifications/stream/route.ts | — |
| API | GET | /api/v1/school/operations/dashboard | apps/web/src/app/api/v1/school/operations/dashboard/route.ts | — |
| API | GET | /api/v1/school/operations/eligible-students | apps/web/src/app/api/v1/school/operations/eligible-students/route.ts | — |
| API | POST | /api/v1/school/payments/checkout | apps/web/src/app/api/v1/school/payments/checkout/route.ts | — |
| API | POST | /api/v1/school/payments/sandbox | apps/web/src/app/api/v1/school/payments/sandbox/route.ts | — |
| API | POST | /api/v1/school/payments/verify | apps/web/src/app/api/v1/school/payments/verify/route.ts | — |
| API | POST | /api/v1/school/payroll/advances | apps/web/src/app/api/v1/school/payroll/advances/route.ts | — |
| API | GET, POST | /api/v1/school/payroll/payslips | apps/web/src/app/api/v1/school/payroll/payslips/route.ts | — |
| API | GET, POST | /api/v1/school/payroll/periods | apps/web/src/app/api/v1/school/payroll/periods/route.ts | — |
| API | GET, POST | /api/v1/school/payroll/runs | apps/web/src/app/api/v1/school/payroll/runs/route.ts | — |
| API | POST | /api/v1/school/payroll/runs/:id/approve | apps/web/src/app/api/v1/school/payroll/runs/[id]/approve/route.ts | — |
| API | POST | /api/v1/school/payroll/runs/:id/calculate | apps/web/src/app/api/v1/school/payroll/runs/[id]/calculate/route.ts | — |
| API | POST | /api/v1/school/payroll/runs/:id/disburse | apps/web/src/app/api/v1/school/payroll/runs/[id]/disburse/route.ts | — |
| API | GET | /api/v1/school/payroll/runs/:id/export | apps/web/src/app/api/v1/school/payroll/runs/[id]/export/route.ts | — |
| API | POST | /api/v1/school/payroll/runs/:id/post | apps/web/src/app/api/v1/school/payroll/runs/[id]/post/route.ts | — |
| API | POST | /api/v1/school/payroll/statutory | apps/web/src/app/api/v1/school/payroll/statutory/route.ts | — |
| API | POST | /api/v1/school/procurement/goods-receipts | apps/web/src/app/api/v1/school/procurement/goods-receipts/route.ts | — |
| API | POST | /api/v1/school/procurement/purchase-orders | apps/web/src/app/api/v1/school/procurement/purchase-orders/route.ts | — |
| API | GET, POST | /api/v1/school/procurement/purchase-returns | apps/web/src/app/api/v1/school/procurement/purchase-returns/route.ts | — |
| API | PATCH | /api/v1/school/procurement/purchase-returns/:returnId/decision | apps/web/src/app/api/v1/school/procurement/purchase-returns/[returnId]/decision/route.ts | — |
| API | POST | /api/v1/school/procurement/quotations | apps/web/src/app/api/v1/school/procurement/quotations/route.ts | — |
| API | GET, POST | /api/v1/school/procurement/requisitions | apps/web/src/app/api/v1/school/procurement/requisitions/route.ts | — |
| API | PATCH | /api/v1/school/procurement/requisitions/:requisitionId/decision | apps/web/src/app/api/v1/school/procurement/requisitions/[requisitionId]/decision/route.ts | — |
| API | POST | /api/v1/school/push/subscribe | apps/web/src/app/api/v1/school/push/subscribe/route.ts | — |
| API | POST | /api/v1/school/push/unsubscribe | apps/web/src/app/api/v1/school/push/unsubscribe/route.ts | — |
| API | GET, POST | /api/v1/school/reports | apps/web/src/app/api/v1/school/reports/route.ts | — |
| API | GET, PATCH | /api/v1/school/reports/:id | apps/web/src/app/api/v1/school/reports/[id]/route.ts | — |
| API | POST | /api/v1/school/reports/:id/execute | apps/web/src/app/api/v1/school/reports/[id]/execute/route.ts | — |
| API | POST | /api/v1/school/reports/:id/export | apps/web/src/app/api/v1/school/reports/[id]/export/route.ts | — |
| API | POST | /api/v1/school/reports/:id/schedule | apps/web/src/app/api/v1/school/reports/[id]/schedule/route.ts | — |
| API | POST | /api/v1/school/reports/:id/share | apps/web/src/app/api/v1/school/reports/[id]/share/route.ts | — |
| API | POST | /api/v1/school/reports/:id/validate | apps/web/src/app/api/v1/school/reports/[id]/validate/route.ts | — |
| API | GET | /api/v1/school/reports/exports | apps/web/src/app/api/v1/school/reports/exports/route.ts | — |
| API | GET | /api/v1/school/reports/exports/:exportId/download | apps/web/src/app/api/v1/school/reports/exports/[exportId]/download/route.ts | — |
| API | GET | /api/v1/school/reports/schedules | apps/web/src/app/api/v1/school/reports/schedules/route.ts | — |
| API | GET | /api/v1/school/reports/templates | apps/web/src/app/api/v1/school/reports/templates/route.ts | — |
| API | GET, POST | /api/v1/school/salary-structures | apps/web/src/app/api/v1/school/salary-structures/route.ts | — |
| API | GET | /api/v1/school/search | apps/web/src/app/api/v1/school/search/route.ts | — |
| API | GET | /api/v1/school/self-service | apps/web/src/app/api/v1/school/self-service/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/assets | apps/web/src/app/api/v1/school/self-service/employee/assets/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/attendance | apps/web/src/app/api/v1/school/self-service/employee/attendance/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/documents | apps/web/src/app/api/v1/school/self-service/employee/documents/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/documents/:documentId | apps/web/src/app/api/v1/school/self-service/employee/documents/[documentId]/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/self-service/employee/leave | apps/web/src/app/api/v1/school/self-service/employee/leave/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/payslips | apps/web/src/app/api/v1/school/self-service/employee/payslips/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/payslips/:payslipId | apps/web/src/app/api/v1/school/self-service/employee/payslips/[payslipId]/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/profile | apps/web/src/app/api/v1/school/self-service/employee/profile/route.ts | — |
| API | GET | /api/v1/school/self-service/employee/tasks | apps/web/src/app/api/v1/school/self-service/employee/tasks/route.ts | — |
| API | PATCH | /api/v1/school/self-service/employee/tasks/:taskId | apps/web/src/app/api/v1/school/self-service/employee/tasks/[taskId]/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/academics | apps/web/src/app/api/v1/school/self-service/parent/academics/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/assets | apps/web/src/app/api/v1/school/self-service/parent/assets/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/attendance | apps/web/src/app/api/v1/school/self-service/parent/attendance/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/attendance/detail | apps/web/src/app/api/v1/school/self-service/parent/attendance/detail/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/calendar | apps/web/src/app/api/v1/school/self-service/parent/calendar/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/parent/documents | apps/web/src/app/api/v1/school/self-service/parent/documents/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/documents/:fileAssetId | apps/web/src/app/api/v1/school/self-service/parent/documents/[fileAssetId]/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/documents/certificates/:certId/pdf | apps/web/src/app/api/v1/school/self-service/parent/documents/certificates/[certId]/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/documents/id-card/pdf | apps/web/src/app/api/v1/school/self-service/parent/documents/id-card/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/examinations | apps/web/src/app/api/v1/school/self-service/parent/examinations/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/fees/structure | apps/web/src/app/api/v1/school/self-service/parent/fees/structure/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/homework | apps/web/src/app/api/v1/school/self-service/parent/homework/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/homework/:id | apps/web/src/app/api/v1/school/self-service/parent/homework/[id]/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/parent/hostel/consent | apps/web/src/app/api/v1/school/self-service/parent/hostel/consent/route.ts | — |
| API | POST | /api/v1/school/self-service/parent/hostel/leave | apps/web/src/app/api/v1/school/self-service/parent/hostel/leave/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/self-service/parent/leave | apps/web/src/app/api/v1/school/self-service/parent/leave/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/library | apps/web/src/app/api/v1/school/self-service/parent/library/route.ts | — |
| API | POST | /api/v1/school/self-service/parent/library/loans/:loanId/renew | apps/web/src/app/api/v1/school/self-service/parent/library/loans/[loanId]/renew/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/parent/meetings | apps/web/src/app/api/v1/school/self-service/parent/meetings/route.ts | — |
| API | PATCH | /api/v1/school/self-service/parent/meetings/:bookingId | apps/web/src/app/api/v1/school/self-service/parent/meetings/[bookingId]/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/parent/messages | apps/web/src/app/api/v1/school/self-service/parent/messages/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/messages/:conversationId | apps/web/src/app/api/v1/school/self-service/parent/messages/[conversationId]/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/profile | apps/web/src/app/api/v1/school/self-service/parent/profile/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/report-cards | apps/web/src/app/api/v1/school/self-service/parent/report-cards/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/report-cards/:id/pdf | apps/web/src/app/api/v1/school/self-service/parent/report-cards/[id]/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/results | apps/web/src/app/api/v1/school/self-service/parent/results/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/timetable | apps/web/src/app/api/v1/school/self-service/parent/timetable/route.ts | — |
| API | GET | /api/v1/school/self-service/parent/transport-hostel | apps/web/src/app/api/v1/school/self-service/parent/transport-hostel/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/requests | apps/web/src/app/api/v1/school/self-service/requests/route.ts | — |
| API | GET, PATCH | /api/v1/school/self-service/requests/review | apps/web/src/app/api/v1/school/self-service/requests/review/route.ts | — |
| API | GET | /api/v1/school/self-service/student/academics | apps/web/src/app/api/v1/school/self-service/student/academics/route.ts | — |
| API | GET | /api/v1/school/self-service/student/attendance | apps/web/src/app/api/v1/school/self-service/student/attendance/route.ts | — |
| API | POST | /api/v1/school/self-service/student/attendance/correction | apps/web/src/app/api/v1/school/self-service/student/attendance/correction/route.ts | — |
| API | GET | /api/v1/school/self-service/student/certificates/:id/pdf | apps/web/src/app/api/v1/school/self-service/student/certificates/[id]/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/student/documents | apps/web/src/app/api/v1/school/self-service/student/documents/route.ts | — |
| API | GET | /api/v1/school/self-service/student/documents/:fileAssetId | apps/web/src/app/api/v1/school/self-service/student/documents/[fileAssetId]/route.ts | — |
| API | GET | /api/v1/school/self-service/student/examinations | apps/web/src/app/api/v1/school/self-service/student/examinations/route.ts | — |
| API | GET | /api/v1/school/self-service/student/examinations/admit-cards/:id/pdf | apps/web/src/app/api/v1/school/self-service/student/examinations/admit-cards/[id]/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/student/fees | apps/web/src/app/api/v1/school/self-service/student/fees/route.ts | — |
| API | GET | /api/v1/school/self-service/student/homework | apps/web/src/app/api/v1/school/self-service/student/homework/route.ts | — |
| API | GET | /api/v1/school/self-service/student/homework/attachments/:fileAssetId | apps/web/src/app/api/v1/school/self-service/student/homework/attachments/[fileAssetId]/route.ts | — |
| API | GET | /api/v1/school/self-service/student/id-card | apps/web/src/app/api/v1/school/self-service/student/id-card/route.ts | — |
| API | GET | /api/v1/school/self-service/student/id-card/pdf | apps/web/src/app/api/v1/school/self-service/student/id-card/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/student/lessons/:lessonId | apps/web/src/app/api/v1/school/self-service/student/lessons/[lessonId]/route.ts | — |
| API | POST | /api/v1/school/self-service/student/library/loans/:loanId/renew | apps/web/src/app/api/v1/school/self-service/student/library/loans/[loanId]/renew/route.ts | — |
| API | POST | /api/v1/school/self-service/student/library/reserve | apps/web/src/app/api/v1/school/self-service/student/library/reserve/route.ts | — |
| API | GET | /api/v1/school/self-service/student/notices | apps/web/src/app/api/v1/school/self-service/student/notices/route.ts | — |
| API | GET | /api/v1/school/self-service/student/photo | apps/web/src/app/api/v1/school/self-service/student/photo/route.ts | — |
| API | GET | /api/v1/school/self-service/student/profile | apps/web/src/app/api/v1/school/self-service/student/profile/route.ts | — |
| API | GET | /api/v1/school/self-service/student/quizzes | apps/web/src/app/api/v1/school/self-service/student/quizzes/route.ts | — |
| API | GET | /api/v1/school/self-service/student/quizzes/attempts/:attemptId/result | apps/web/src/app/api/v1/school/self-service/student/quizzes/attempts/[attemptId]/result/route.ts | — |
| API | GET | /api/v1/school/self-service/student/report-cards | apps/web/src/app/api/v1/school/self-service/student/report-cards/route.ts | — |
| API | GET | /api/v1/school/self-service/student/report-cards/:id/pdf | apps/web/src/app/api/v1/school/self-service/student/report-cards/[id]/pdf/route.ts | — |
| API | GET | /api/v1/school/self-service/student/results | apps/web/src/app/api/v1/school/self-service/student/results/route.ts | — |
| API | GET | /api/v1/school/self-service/student/school-logo | apps/web/src/app/api/v1/school/self-service/student/school-logo/route.ts | — |
| API | GET | /api/v1/school/self-service/student/timetable | apps/web/src/app/api/v1/school/self-service/student/timetable/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/analytics | apps/web/src/app/api/v1/school/self-service/teacher/analytics/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/teacher/announcements | apps/web/src/app/api/v1/school/self-service/teacher/announcements/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/attendance/history | apps/web/src/app/api/v1/school/self-service/teacher/attendance/history/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/self-service/teacher/class-teacher | apps/web/src/app/api/v1/school/self-service/teacher/class-teacher/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/classes | apps/web/src/app/api/v1/school/self-service/teacher/classes/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/teacher/lesson-plans | apps/web/src/app/api/v1/school/self-service/teacher/lesson-plans/route.ts | — |
| API | POST | /api/v1/school/self-service/teacher/lesson-plans/:id/review | apps/web/src/app/api/v1/school/self-service/teacher/lesson-plans/[id]/review/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/marks/:examinationId | apps/web/src/app/api/v1/school/self-service/teacher/marks/[examinationId]/route.ts | — |
| API | POST | /api/v1/school/self-service/teacher/marks/:examinationId/bulk | apps/web/src/app/api/v1/school/self-service/teacher/marks/[examinationId]/bulk/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/marks/examinations | apps/web/src/app/api/v1/school/self-service/teacher/marks/examinations/route.ts | — |
| API | GET, PATCH | /api/v1/school/self-service/teacher/meetings | apps/web/src/app/api/v1/school/self-service/teacher/meetings/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/messages | apps/web/src/app/api/v1/school/self-service/teacher/messages/route.ts | — |
| API | GET, POST | /api/v1/school/self-service/teacher/messages/:conversationId | apps/web/src/app/api/v1/school/self-service/teacher/messages/[conversationId]/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/schedule | apps/web/src/app/api/v1/school/self-service/teacher/schedule/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/students | apps/web/src/app/api/v1/school/self-service/teacher/students/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/students/:id | apps/web/src/app/api/v1/school/self-service/teacher/students/[id]/route.ts | — |
| API | GET | /api/v1/school/self-service/teacher/tasks | apps/web/src/app/api/v1/school/self-service/teacher/tasks/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/settings/academic-sessions | apps/web/src/app/api/v1/school/settings/academic-sessions/route.ts | — |
| API | GET, POST | /api/v1/school/settings/branches | apps/web/src/app/api/v1/school/settings/branches/route.ts | — |
| API | GET, PATCH | /api/v1/school/settings/mobile | apps/web/src/app/api/v1/school/settings/mobile/route.ts | — |
| API | GET, PATCH | /api/v1/school/settings/profile | apps/web/src/app/api/v1/school/settings/profile/route.ts | — |
| API | DELETE, GET | /api/v1/school/settings/security/sessions | apps/web/src/app/api/v1/school/settings/security/sessions/route.ts | — |
| API | DELETE, GET, PATCH, POST | /api/v1/school/settings/security/two-factor | apps/web/src/app/api/v1/school/settings/security/two-factor/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/settings/users | apps/web/src/app/api/v1/school/settings/users/route.ts | — |
| API | GET, POST | /api/v1/school/students | apps/web/src/app/api/v1/school/students/route.ts | — |
| API | GET, PATCH | /api/v1/school/students/:id | apps/web/src/app/api/v1/school/students/[id]/route.ts | — |
| API | POST | /api/v1/school/students/:id/certificates | apps/web/src/app/api/v1/school/students/[id]/certificates/route.ts | — |
| API | PATCH, POST | /api/v1/school/students/:id/documents | apps/web/src/app/api/v1/school/students/[id]/documents/route.ts | — |
| API | POST | /api/v1/school/students/:id/enroll | apps/web/src/app/api/v1/school/students/[id]/enroll/route.ts | — |
| API | GET | /api/v1/school/students/:id/files/:fileAssetId | apps/web/src/app/api/v1/school/students/[id]/files/[fileAssetId]/route.ts | — |
| API | PATCH, POST | /api/v1/school/students/:id/guardians | apps/web/src/app/api/v1/school/students/[id]/guardians/route.ts | — |
| API | POST | /api/v1/school/students/:id/id-card | apps/web/src/app/api/v1/school/students/[id]/id-card/route.ts | — |
| API | POST | /api/v1/school/students/:id/invite | apps/web/src/app/api/v1/school/students/[id]/invite/route.ts | — |
| API | POST | /api/v1/school/students/:id/lifecycle | apps/web/src/app/api/v1/school/students/[id]/lifecycle/route.ts | — |
| API | GET, POST | /api/v1/school/students/:id/siblings | apps/web/src/app/api/v1/school/students/[id]/siblings/route.ts | — |
| API | POST | /api/v1/school/students/:id/transfer | apps/web/src/app/api/v1/school/students/[id]/transfer/route.ts | — |
| API | POST | /api/v1/school/students/:id/withdraw | apps/web/src/app/api/v1/school/students/[id]/withdraw/route.ts | — |
| API | GET | /api/v1/school/students/analytics | apps/web/src/app/api/v1/school/students/analytics/route.ts | — |
| API | GET, POST | /api/v1/school/students/certificates | apps/web/src/app/api/v1/school/students/certificates/route.ts | — |
| API | GET, POST | /api/v1/school/students/certificates/export | apps/web/src/app/api/v1/school/students/certificates/export/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/students/custom-fields | apps/web/src/app/api/v1/school/students/custom-fields/route.ts | — |
| API | PATCH | /api/v1/school/students/documents/branding | apps/web/src/app/api/v1/school/students/documents/branding/route.ts | — |
| API | GET, POST | /api/v1/school/students/documents/branding/asset | apps/web/src/app/api/v1/school/students/documents/branding/asset/route.ts | — |
| API | GET | /api/v1/school/students/documents/context | apps/web/src/app/api/v1/school/students/documents/context/route.ts | — |
| API | POST | /api/v1/school/students/export | apps/web/src/app/api/v1/school/students/export/route.ts | — |
| API | GET, POST | /api/v1/school/students/id-cards | apps/web/src/app/api/v1/school/students/id-cards/route.ts | — |
| API | GET, POST | /api/v1/school/students/id-cards/export | apps/web/src/app/api/v1/school/students/id-cards/export/route.ts | — |
| API | GET, POST | /api/v1/school/students/import | apps/web/src/app/api/v1/school/students/import/route.ts | — |
| API | GET, POST | /api/v1/school/students/import/:batchId | apps/web/src/app/api/v1/school/students/import/[batchId]/route.ts | — |
| API | GET, POST | /api/v1/school/students/metadata | apps/web/src/app/api/v1/school/students/metadata/route.ts | — |
| API | POST | /api/v1/school/students/promotions/execute | apps/web/src/app/api/v1/school/students/promotions/execute/route.ts | — |
| API | POST | /api/v1/school/students/promotions/preview | apps/web/src/app/api/v1/school/students/promotions/preview/route.ts | — |
| API | POST | /api/v1/school/support/bug-reports | apps/web/src/app/api/v1/school/support/bug-reports/route.ts | — |
| API | GET | /api/v1/school/support/categories | apps/web/src/app/api/v1/school/support/categories/route.ts | — |
| API | POST | /api/v1/school/support/feature-requests | apps/web/src/app/api/v1/school/support/feature-requests/route.ts | — |
| API | GET, POST | /api/v1/school/support/tickets | apps/web/src/app/api/v1/school/support/tickets/route.ts | — |
| API | GET | /api/v1/school/support/tickets/:ticketId | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/route.ts | — |
| API | POST | /api/v1/school/support/tickets/:ticketId/attachments | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/attachments/route.ts | — |
| API | GET | /api/v1/school/support/tickets/:ticketId/attachments/:attachmentId | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/attachments/[attachmentId]/route.ts | — |
| API | POST | /api/v1/school/support/tickets/:ticketId/feedback | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/feedback/route.ts | — |
| API | POST | /api/v1/school/support/tickets/:ticketId/reopen | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/reopen/route.ts | — |
| API | POST | /api/v1/school/support/tickets/:ticketId/reply | apps/web/src/app/api/v1/school/support/tickets/[ticketId]/reply/route.ts | — |
| API | GET | /api/v1/school/tasks | apps/web/src/app/api/v1/school/tasks/route.ts | — |
| API | GET | /api/v1/school/teachers | apps/web/src/app/api/v1/school/teachers/route.ts | — |
| API | POST | /api/v1/school/teachers/:id/assignments | apps/web/src/app/api/v1/school/teachers/[id]/assignments/route.ts | — |
| API | GET, POST | /api/v1/school/timetables | apps/web/src/app/api/v1/school/timetables/route.ts | — |
| API | GET, PUT | /api/v1/school/timetables/:timetableId | apps/web/src/app/api/v1/school/timetables/[timetableId]/route.ts | — |
| API | DELETE, POST | /api/v1/school/timetables/:timetableId/generate | apps/web/src/app/api/v1/school/timetables/[timetableId]/generate/route.ts | — |
| API | POST | /api/v1/school/timetables/:timetableId/publish | apps/web/src/app/api/v1/school/timetables/[timetableId]/publish/route.ts | — |
| API | GET, POST | /api/v1/school/timetables/daily | apps/web/src/app/api/v1/school/timetables/daily/route.ts | — |
| API | GET | /api/v1/school/timetables/publications/:publicationId/pdf | apps/web/src/app/api/v1/school/timetables/publications/[publicationId]/pdf/route.ts | — |
| API | GET | /api/v1/school/timetables/substitutes | apps/web/src/app/api/v1/school/timetables/substitutes/route.ts | — |
| API | GET, POST | /api/v1/school/transport/allocations | apps/web/src/app/api/v1/school/transport/allocations/route.ts | — |
| API | PATCH | /api/v1/school/transport/allocations/:allocationId | apps/web/src/app/api/v1/school/transport/allocations/[allocationId]/route.ts | — |
| API | POST | /api/v1/school/transport/allocations/:allocationId/cancel | apps/web/src/app/api/v1/school/transport/allocations/[allocationId]/cancel/route.ts | — |
| API | GET, POST | /api/v1/school/transport/communication | apps/web/src/app/api/v1/school/transport/communication/route.ts | — |
| API | GET, POST | /api/v1/school/transport/complaints | apps/web/src/app/api/v1/school/transport/complaints/route.ts | — |
| API | PATCH | /api/v1/school/transport/complaints/:complaintId | apps/web/src/app/api/v1/school/transport/complaints/[complaintId]/route.ts | — |
| API | GET | /api/v1/school/transport/driver | apps/web/src/app/api/v1/school/transport/driver/route.ts | — |
| API | GET, POST | /api/v1/school/transport/driver/attendance | apps/web/src/app/api/v1/school/transport/driver/attendance/route.ts | — |
| API | POST | /api/v1/school/transport/driver/communication | apps/web/src/app/api/v1/school/transport/driver/communication/route.ts | — |
| API | GET, POST | /api/v1/school/transport/driver/documents | apps/web/src/app/api/v1/school/transport/driver/documents/route.ts | — |
| API | POST | /api/v1/school/transport/driver/duties/:tripId/leave-or-change | apps/web/src/app/api/v1/school/transport/driver/duties/[tripId]/leave-or-change/route.ts | — |
| API | POST | /api/v1/school/transport/driver/files | apps/web/src/app/api/v1/school/transport/driver/files/route.ts | — |
| API | POST | /api/v1/school/transport/driver/odometer | apps/web/src/app/api/v1/school/transport/driver/odometer/route.ts | — |
| API | POST | /api/v1/school/transport/driver/trips/:tripId/delay | apps/web/src/app/api/v1/school/transport/driver/trips/[tripId]/delay/route.ts | — |
| API | POST | /api/v1/school/transport/driver/trips/:tripId/location | apps/web/src/app/api/v1/school/transport/driver/trips/[tripId]/location/route.ts | — |
| API | GET, POST | /api/v1/school/transport/driver/trips/:tripId/operations | apps/web/src/app/api/v1/school/transport/driver/trips/[tripId]/operations/route.ts | — |
| API | PATCH | /api/v1/school/transport/driver/trips/:tripId/status | apps/web/src/app/api/v1/school/transport/driver/trips/[tripId]/status/route.ts | — |
| API | POST | /api/v1/school/transport/driver/trips/:tripId/student-card | apps/web/src/app/api/v1/school/transport/driver/trips/[tripId]/student-card/route.ts | — |
| API | GET, POST | /api/v1/school/transport/emergencies | apps/web/src/app/api/v1/school/transport/emergencies/route.ts | — |
| API | PATCH | /api/v1/school/transport/emergencies/:alertId | apps/web/src/app/api/v1/school/transport/emergencies/[alertId]/route.ts | — |
| API | GET, POST | /api/v1/school/transport/expenses | apps/web/src/app/api/v1/school/transport/expenses/route.ts | — |
| API | GET | /api/v1/school/transport/fees | apps/web/src/app/api/v1/school/transport/fees/route.ts | — |
| API | POST | /api/v1/school/transport/files | apps/web/src/app/api/v1/school/transport/files/route.ts | — |
| API | GET | /api/v1/school/transport/files/:fileAssetId | apps/web/src/app/api/v1/school/transport/files/[fileAssetId]/route.ts | — |
| API | GET, POST | /api/v1/school/transport/fuel-logs | apps/web/src/app/api/v1/school/transport/fuel-logs/route.ts | — |
| API | GET, POST | /api/v1/school/transport/incidents | apps/web/src/app/api/v1/school/transport/incidents/route.ts | — |
| API | PATCH | /api/v1/school/transport/incidents/:incidentId | apps/web/src/app/api/v1/school/transport/incidents/[incidentId]/route.ts | — |
| API | GET, POST | /api/v1/school/transport/maintenance | apps/web/src/app/api/v1/school/transport/maintenance/route.ts | — |
| API | PATCH | /api/v1/school/transport/maintenance/:recordId | apps/web/src/app/api/v1/school/transport/maintenance/[recordId]/route.ts | — |
| API | GET | /api/v1/school/transport/reports | apps/web/src/app/api/v1/school/transport/reports/route.ts | — |
| API | GET, POST | /api/v1/school/transport/requests | apps/web/src/app/api/v1/school/transport/requests/route.ts | — |
| API | PATCH | /api/v1/school/transport/requests/:requestId | apps/web/src/app/api/v1/school/transport/requests/[requestId]/route.ts | — |
| API | GET, POST | /api/v1/school/transport/routes | apps/web/src/app/api/v1/school/transport/routes/route.ts | — |
| API | PATCH | /api/v1/school/transport/routes/:routeId/replace-vehicle | apps/web/src/app/api/v1/school/transport/routes/[routeId]/replace-vehicle/route.ts | — |
| API | PATCH, POST, PUT | /api/v1/school/transport/routes/:routeId/stops | apps/web/src/app/api/v1/school/transport/routes/[routeId]/stops/route.ts | — |
| API | GET, POST | /api/v1/school/transport/staff | apps/web/src/app/api/v1/school/transport/staff/route.ts | — |
| API | GET, POST | /api/v1/school/transport/stops | apps/web/src/app/api/v1/school/transport/stops/route.ts | — |
| API | POST | /api/v1/school/transport/substitutions | apps/web/src/app/api/v1/school/transport/substitutions/route.ts | — |
| API | POST | /api/v1/school/transport/telemetry | apps/web/src/app/api/v1/school/transport/telemetry/route.ts | — |
| API | GET, POST | /api/v1/school/transport/trips | apps/web/src/app/api/v1/school/transport/trips/route.ts | — |
| API | GET, POST | /api/v1/school/transport/trips/:tripId/checklist | apps/web/src/app/api/v1/school/transport/trips/[tripId]/checklist/route.ts | — |
| API | POST | /api/v1/school/transport/trips/:tripId/delay | apps/web/src/app/api/v1/school/transport/trips/[tripId]/delay/route.ts | — |
| API | POST | /api/v1/school/transport/trips/:tripId/passengers | apps/web/src/app/api/v1/school/transport/trips/[tripId]/passengers/route.ts | — |
| API | GET, POST | /api/v1/school/transport/trips/:tripId/reconciliation | apps/web/src/app/api/v1/school/transport/trips/[tripId]/reconciliation/route.ts | — |
| API | PATCH | /api/v1/school/transport/trips/:tripId/status | apps/web/src/app/api/v1/school/transport/trips/[tripId]/status/route.ts | — |
| API | PATCH | /api/v1/school/transport/trips/:tripId/stop-progress | apps/web/src/app/api/v1/school/transport/trips/[tripId]/stop-progress/route.ts | — |
| API | GET, POST | /api/v1/school/transport/vehicle-documents | apps/web/src/app/api/v1/school/transport/vehicle-documents/route.ts | — |
| API | PATCH | /api/v1/school/transport/vehicle-documents/:documentId | apps/web/src/app/api/v1/school/transport/vehicle-documents/[documentId]/route.ts | — |
| API | GET, POST | /api/v1/school/transport/vehicles | apps/web/src/app/api/v1/school/transport/vehicles/route.ts | — |
| API | PATCH | /api/v1/school/transport/vehicles/:vehicleId | apps/web/src/app/api/v1/school/transport/vehicles/[vehicleId]/route.ts | — |
| API | GET, PATCH | /api/v1/school/website | apps/web/src/app/api/v1/school/website/route.ts | — |
| API | POST | /api/v1/school/website/apply-template | apps/web/src/app/api/v1/school/website/apply-template/route.ts | — |
| API | GET | /api/v1/school/website/configuration | apps/web/src/app/api/v1/school/website/configuration/route.ts | — |
| API | PATCH | /api/v1/school/website/footer | apps/web/src/app/api/v1/school/website/footer/route.ts | — |
| API | PATCH | /api/v1/school/website/header | apps/web/src/app/api/v1/school/website/header/route.ts | — |
| API | GET, POST | /api/v1/school/website/media | apps/web/src/app/api/v1/school/website/media/route.ts | — |
| API | DELETE, PATCH, PUT | /api/v1/school/website/media/:assetId | apps/web/src/app/api/v1/school/website/media/[assetId]/route.ts | — |
| API | PATCH | /api/v1/school/website/navigation | apps/web/src/app/api/v1/school/website/navigation/route.ts | — |
| API | GET, POST | /api/v1/school/website/overview | apps/web/src/app/api/v1/school/website/overview/route.ts | — |
| API | GET, POST | /api/v1/school/website/pages | apps/web/src/app/api/v1/school/website/pages/route.ts | — |
| API | PATCH | /api/v1/school/website/pages/:pageId | apps/web/src/app/api/v1/school/website/pages/[pageId]/route.ts | — |
| API | POST | /api/v1/school/website/pages/manage | apps/web/src/app/api/v1/school/website/pages/manage/route.ts | — |
| API | POST | /api/v1/school/website/preview | apps/web/src/app/api/v1/school/website/preview/route.ts | — |
| API | DELETE | /api/v1/school/website/preview/:tokenId | apps/web/src/app/api/v1/school/website/preview/[tokenId]/route.ts | — |
| API | POST | /api/v1/school/website/releases | apps/web/src/app/api/v1/school/website/releases/route.ts | — |
| API | GET, PATCH, POST | /api/v1/school/website/setup | apps/web/src/app/api/v1/school/website/setup/route.ts | — |
| API | PATCH | /api/v1/school/website/theme | apps/web/src/app/api/v1/school/website/theme/route.ts | — |
| API | GET, PATCH | /api/v1/school/workspace | apps/web/src/app/api/v1/school/workspace/route.ts | — |
| API | POST | /api/v1/school/workspace/switch-branch | apps/web/src/app/api/v1/school/workspace/switch-branch/route.ts | — |
| API | POST | /api/v1/school/workspace/switch-school | apps/web/src/app/api/v1/school/workspace/switch-school/route.ts | — |
| API | POST | /api/v1/school/workspace/switch-session | apps/web/src/app/api/v1/school/workspace/switch-session/route.ts | — |
| API | POST | /api/v1/webhooks/email/:endpointId | apps/web/src/app/api/v1/webhooks/email/[endpointId]/route.ts | — |
| API | POST | /api/v1/webhooks/razorpay | apps/web/src/app/api/v1/webhooks/razorpay/route.ts | — |
| API | POST | /api/v1/webhooks/sms/:endpointId | apps/web/src/app/api/v1/webhooks/sms/[endpointId]/route.ts | — |
| API | GET, POST | /api/v1/webhooks/whatsapp/:endpointId | apps/web/src/app/api/v1/webhooks/whatsapp/[endpointId]/route.ts | — |
| API | GET | /api/v1/website-builder/component-categories | apps/web/src/app/api/v1/website-builder/component-categories/route.ts | — |
| API | GET | /api/v1/website-builder/components | apps/web/src/app/api/v1/website-builder/components/route.ts | — |
| API | GET, PATCH | /api/v1/website-builder/components/:key | apps/web/src/app/api/v1/website-builder/components/[key]/route.ts | — |
| API | GET, POST | /api/v1/website-builder/favorites | apps/web/src/app/api/v1/website-builder/favorites/route.ts | — |
| API | DELETE | /api/v1/website-builder/favorites/:id | apps/web/src/app/api/v1/website-builder/favorites/[id]/route.ts | — |
| API | POST | /api/v1/website-builder/pages/:pageId/archive | apps/web/src/app/api/v1/website-builder/pages/[pageId]/archive/route.ts | — |
| API | POST | /api/v1/website-builder/pages/:pageId/duplicate | apps/web/src/app/api/v1/website-builder/pages/[pageId]/duplicate/route.ts | — |
| API | PATCH | /api/v1/website-builder/preferences | apps/web/src/app/api/v1/website-builder/preferences/route.ts | — |
| API | GET, POST | /api/v1/website-builder/saved-sections | apps/web/src/app/api/v1/website-builder/saved-sections/route.ts | — |
| API | DELETE | /api/v1/website-builder/saved-sections/:sectionId | apps/web/src/app/api/v1/website-builder/saved-sections/[sectionId]/route.ts | — |
| API | GET | /api/v1/website-builder/templates | apps/web/src/app/api/v1/website-builder/templates/route.ts | — |
| API | GET | /api/v1/website-builder/templates/:id | apps/web/src/app/api/v1/website-builder/templates/[id]/route.ts | — |
| API | POST | /api/v1/website-builder/websites/:id/apply-template | apps/web/src/app/api/v1/website-builder/websites/[id]/apply-template/route.ts | — |
| API | POST | /api/v1/website-builder/websites/:id/checkpoints | apps/web/src/app/api/v1/website-builder/websites/[id]/checkpoints/route.ts | — |
| API | GET, PATCH | /api/v1/website-builder/websites/:id/draft | apps/web/src/app/api/v1/website-builder/websites/[id]/draft/route.ts | — |
| API | GET, POST | /api/v1/website-builder/websites/:id/pages | apps/web/src/app/api/v1/website-builder/websites/[id]/pages/route.ts | — |
| API | POST | /api/v1/website-builder/websites/:id/preview | apps/web/src/app/api/v1/website-builder/websites/[id]/preview/route.ts | — |
| API | GET | /api/v1/websites/:id/analytics | apps/web/src/app/api/v1/websites/[id]/analytics/route.ts | — |
| API | GET, POST | /api/v1/websites/:id/redirects | apps/web/src/app/api/v1/websites/[id]/redirects/route.ts | — |
| API | PATCH | /api/v1/websites/:id/redirects/:redirectId | apps/web/src/app/api/v1/websites/[id]/redirects/[redirectId]/route.ts | — |
| API | GET, POST | /api/v1/websites/:id/releases | apps/web/src/app/api/v1/websites/[id]/releases/route.ts | — |
| API | GET | /api/v1/websites/:id/releases/:releaseId | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/route.ts | — |
| API | POST | /api/v1/websites/:id/releases/:releaseId/approve | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/approve/route.ts | — |
| API | POST | /api/v1/websites/:id/releases/:releaseId/publish | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/publish/route.ts | — |
| API | POST | /api/v1/websites/:id/releases/:releaseId/rollback | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/rollback/route.ts | — |
| API | POST | /api/v1/websites/:id/releases/:releaseId/schedule | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/schedule/route.ts | — |
| API | POST | /api/v1/websites/:id/releases/:releaseId/submit-review | apps/web/src/app/api/v1/websites/[id]/releases/[releaseId]/submit-review/route.ts | — |
| API | GET, PATCH | /api/v1/websites/:id/seo | apps/web/src/app/api/v1/websites/[id]/seo/route.ts | — |
| API | POST | /api/v1/websites/:id/seo/audit | apps/web/src/app/api/v1/websites/[id]/seo/audit/route.ts | — |
| API | POST | /api/v1/websites/:id/seo/verification | apps/web/src/app/api/v1/websites/[id]/seo/verification/route.ts | — |
| API | POST | /api/v1/websites/:id/unpublish | apps/web/src/app/api/v1/websites/[id]/unpublish/route.ts | — |
| API | POST | /api/v1/websites/:id/validate | apps/web/src/app/api/v1/websites/[id]/validate/route.ts | — |
| PAGE | GET | /app/:schoolSlug | apps/web/src/app/app/[schoolSlug]/page.tsx | — |
| API | GET | /app/:schoolSlug/icons/:fileName | apps/web/src/app/app/[schoolSlug]/icons/[fileName]/route.ts | — |
| PAGE | GET | /app/:schoolSlug/launch | apps/web/src/app/app/[schoolSlug]/launch/page.tsx | — |
| API | GET | /app/:schoolSlug/manifest.webmanifest | apps/web/src/app/app/[schoolSlug]/manifest.webmanifest/route.ts | — |
| API | GET | /app/:schoolSlug/service-worker | apps/web/src/app/app/[schoolSlug]/service-worker/route.ts | — |
| PAGE | GET | /billing | apps/web/src/app/(portal)/billing/page.tsx | (portal) |
| PAGE | GET | /book-demo | apps/web/src/app/(marketing)/book-demo/page.tsx | (marketing) |
| PAGE | GET | /brand | apps/web/src/app/(marketing)/brand/page.tsx | (marketing) |
| PAGE | GET | /changelog | apps/web/src/app/(marketing)/changelog/page.tsx | (marketing) |
| PAGE | GET | /changelog/:slug | apps/web/src/app/(marketing)/changelog/[slug]/page.tsx | (marketing) |
| PAGE | GET | /company/vision | apps/web/src/app/(marketing)/company/vision/page.tsx | (marketing) |
| PAGE | GET | /compare | apps/web/src/app/(marketing)/compare/page.tsx | (marketing) |
| PAGE | GET | /contact | apps/web/src/app/(marketing)/contact/page.tsx | (marketing) |
| PAGE | GET | /customers | apps/web/src/app/(marketing)/customers/page.tsx | (marketing) |
| PAGE | GET | /customers/:slug | apps/web/src/app/(marketing)/customers/[slug]/page.tsx | (marketing) |
| PAGE | GET | /data-protection | apps/web/src/app/(marketing)/data-protection/page.tsx | (marketing) |
| PAGE | GET | /demo | apps/web/src/app/(marketing)/demo/page.tsx | (marketing) |
| PAGE | GET | /demo/school | apps/web/src/app/(marketing)/demo/school/page.tsx | (marketing) |
| PAGE | GET | /dev/academics | apps/web/src/app/dev/academics/page.tsx | — |
| PAGE | GET | /dev/analytics | apps/web/src/app/dev/analytics/page.tsx | — |
| PAGE | GET | /dev/attendance | apps/web/src/app/dev/attendance/page.tsx | — |
| PAGE | GET | /dev/automation | apps/web/src/app/dev/automation/page.tsx | — |
| PAGE | GET | /dev/communication | apps/web/src/app/dev/communication/page.tsx | — |
| PAGE | GET | /dev/examinations | apps/web/src/app/dev/examinations/page.tsx | — |
| PAGE | GET | /dev/finance | apps/web/src/app/dev/finance/page.tsx | — |
| PAGE | GET | /dev/hrms | apps/web/src/app/dev/hrms/page.tsx | — |
| PAGE | GET | /dev/librarian-portal | apps/web/src/app/dev/librarian-portal/page.tsx | — |
| PAGE | GET | /dev/lms | apps/web/src/app/dev/lms/page.tsx | — |
| PAGE | GET | /dev/parent-portal | apps/web/src/app/dev/parent-portal/page.tsx | — |
| PAGE | GET | /dev/school-dashboard | apps/web/src/app/dev/school-dashboard/page.tsx | — |
| PAGE | GET | /dev/student-portal | apps/web/src/app/dev/student-portal/page.tsx | — |
| PAGE | GET | /dev/students | apps/web/src/app/dev/students/page.tsx | — |
| PAGE | GET | /dev/ui | apps/web/src/app/dev/ui/page.tsx | — |
| PAGE | GET | /dev/ui/charts | apps/web/src/app/dev/ui/charts/page.tsx | — |
| PAGE | GET | /dev/ui/components | apps/web/src/app/dev/ui/components/page.tsx | — |
| PAGE | GET | /dev/ui/dashboard | apps/web/src/app/dev/ui/dashboard/page.tsx | — |
| PAGE | GET | /dev/ui/feedback | apps/web/src/app/dev/ui/feedback/page.tsx | — |
| PAGE | GET | /dev/ui/forms | apps/web/src/app/dev/ui/forms/page.tsx | — |
| PAGE | GET | /dev/ui/layouts | apps/web/src/app/dev/ui/layouts/page.tsx | — |
| PAGE | GET | /dev/ui/tables | apps/web/src/app/dev/ui/tables/page.tsx | — |
| PAGE | GET | /dev/ui/themes | apps/web/src/app/dev/ui/themes/page.tsx | — |
| PAGE | GET | /dev/ui/typography | apps/web/src/app/dev/ui/typography/page.tsx | — |
| PAGE | GET | /dev/website-builder | apps/web/src/app/dev/website-builder/page.tsx | — |
| PAGE | GET | /dev/website-builder/components | apps/web/src/app/dev/website-builder/components/page.tsx | — |
| PAGE | GET | /dev/website-builder/components/:componentKey | apps/web/src/app/dev/website-builder/components/[componentKey]/page.tsx | — |
| PAGE | GET | /dev/website-builder/editor | apps/web/src/app/dev/website-builder/editor/page.tsx | — |
| PAGE | GET | /dev/website-builder/preview | apps/web/src/app/dev/website-builder/preview/page.tsx | — |
| PAGE | GET | /dev/website-builder/templates | apps/web/src/app/dev/website-builder/templates/page.tsx | — |
| PAGE | GET | /dev/website-builder/templates/:templateId | apps/web/src/app/dev/website-builder/templates/[templateId]/page.tsx | — |
| PAGE | GET | /dev/website-builder/themes | apps/web/src/app/dev/website-builder/themes/page.tsx | — |
| PAGE | GET | /docs | apps/web/src/app/(marketing)/docs/page.tsx | (marketing) |
| PAGE | GET | /docs/*slug | apps/web/src/app/(marketing)/docs/[...slug]/page.tsx | (marketing) |
| PAGE | GET | /download-app | apps/web/src/app/(public)/download-app/page.tsx | (public) |
| PAGE | GET | /download-app/android | apps/web/src/app/(public)/download-app/android/page.tsx | (public) |
| PAGE | GET | /download-app/iphone | apps/web/src/app/(public)/download-app/iphone/page.tsx | (public) |
| PAGE | GET | /faq | apps/web/src/app/(marketing)/faq/page.tsx | (marketing) |
| PAGE | GET | /features | apps/web/src/app/(marketing)/features/page.tsx | (marketing) |
| PAGE | GET | /getting-started | apps/web/src/app/(marketing)/getting-started/page.tsx | (marketing) |
| PAGE | GET | /help | apps/web/src/app/(marketing)/help/page.tsx | (marketing) |
| PAGE | GET | /help/:slug | apps/web/src/app/(marketing)/help/[slug]/page.tsx | (marketing) |
| PAGE | GET | /implementation | apps/web/src/app/(marketing)/implementation/page.tsx | (marketing) |
| PAGE | GET | /login | apps/web/src/app/(auth)/login/page.tsx | (auth) |
| API | GET | /manifest.webmanifest | apps/web/src/app/manifest.webmanifest/route.ts | — |
| PAGE | GET | /partner | apps/web/src/app/partner/page.tsx | — |
| PAGE | GET | /partner-login | apps/web/src/app/(auth)/partner-login/page.tsx | (auth) |
| PAGE | GET | /partner/analytics | apps/web/src/app/partner/(workspace)/analytics/page.tsx | (workspace) |
| PAGE | GET | /partner/application-status | apps/web/src/app/partner/application-status/page.tsx | — |
| PAGE | GET | /partner/apply | apps/web/src/app/partner/apply/page.tsx | — |
| PAGE | GET | /partner/bonuses | apps/web/src/app/partner/(workspace)/bonuses/page.tsx | (workspace) |
| PAGE | GET | /partner/commission-calculator | apps/web/src/app/partner/(workspace)/commission-calculator/page.tsx | (workspace) |
| PAGE | GET | /partner/commissions | apps/web/src/app/partner/(workspace)/commissions/page.tsx | (workspace) |
| PAGE | GET | /partner/commissions/:commissionId | apps/web/src/app/partner/(workspace)/commissions/[commissionId]/page.tsx | (workspace) |
| PAGE | GET | /partner/dashboard | apps/web/src/app/partner/(workspace)/dashboard/page.tsx | (workspace) |
| PAGE | GET | /partner/deals | apps/web/src/app/partner/deals/page.tsx | — |
| PAGE | GET | /partner/demos | apps/web/src/app/partner/(workspace)/demos/page.tsx | (workspace) |
| PAGE | GET | /partner/demos/:id | apps/web/src/app/partner/(workspace)/demos/[id]/page.tsx | (workspace) |
| PAGE | GET | /partner/disputes | apps/web/src/app/partner/(workspace)/disputes/page.tsx | (workspace) |
| PAGE | GET | /partner/earnings | apps/web/src/app/partner/(workspace)/earnings/page.tsx | (workspace) |
| PAGE | GET | /partner/follow-ups | apps/web/src/app/partner/(workspace)/follow-ups/page.tsx | (workspace) |
| API | GET | /partner/icons/:size | apps/web/src/app/partner/icons/[size]/route.ts | — |
| PAGE | GET | /partner/id-card | apps/web/src/app/partner/(workspace)/id-card/page.tsx | (workspace) |
| PAGE | GET | /partner/install | apps/web/src/app/partner/install/page.tsx | — |
| PAGE | GET | /partner/leads | apps/web/src/app/partner/(workspace)/leads/page.tsx | (workspace) |
| PAGE | GET | /partner/leads/:id | apps/web/src/app/partner/(workspace)/leads/[id]/page.tsx | (workspace) |
| PAGE | GET | /partner/leads/new | apps/web/src/app/partner/(workspace)/leads/new/page.tsx | (workspace) |
| PAGE | GET | /partner/login | apps/web/src/app/partner/login/page.tsx | — |
| API | GET | /partner/manifest.webmanifest | apps/web/src/app/partner/manifest.webmanifest/route.ts | — |
| PAGE | GET | /partner/notifications | apps/web/src/app/partner/(workspace)/notifications/page.tsx | (workspace) |
| PAGE | GET | /partner/offline | apps/web/src/app/partner/offline/page.tsx | — |
| PAGE | GET | /partner/onboarding | apps/web/src/app/partner/(workspace)/onboarding/page.tsx | (workspace) |
| PAGE | GET | /partner/onboarding/:id | apps/web/src/app/partner/(workspace)/onboarding/[id]/page.tsx | (workspace) |
| PAGE | GET | /partner/payment-methods | apps/web/src/app/partner/(workspace)/payment-methods/page.tsx | (workspace) |
| PAGE | GET | /partner/performance | apps/web/src/app/partner/performance/page.tsx | — |
| PAGE | GET | /partner/profile | apps/web/src/app/partner/(workspace)/profile/page.tsx | (workspace) |
| PAGE | GET | /partner/prospects | apps/web/src/app/partner/(workspace)/prospects/page.tsx | (workspace) |
| PAGE | GET | /partner/prospects/:id | apps/web/src/app/partner/(workspace)/prospects/[id]/page.tsx | (workspace) |
| PAGE | GET | /partner/referrals | apps/web/src/app/partner/(workspace)/referrals/page.tsx | (workspace) |
| PAGE | GET | /partner/register | apps/web/src/app/partner/register/page.tsx | — |
| PAGE | GET | /partner/renewals | apps/web/src/app/partner/(workspace)/renewals/page.tsx | (workspace) |
| PAGE | GET | /partner/school-earnings | apps/web/src/app/partner/(workspace)/school-earnings/page.tsx | (workspace) |
| PAGE | GET | /partner/schools | apps/web/src/app/partner/(workspace)/schools/page.tsx | (workspace) |
| PAGE | GET | /partner/schools/:schoolId | apps/web/src/app/partner/(workspace)/schools/[schoolId]/page.tsx | (workspace) |
| PAGE | GET | /partner/sign-in | apps/web/src/app/partner/sign-in/page.tsx | — |
| PAGE | GET | /partner/statements | apps/web/src/app/partner/(workspace)/statements/page.tsx | (workspace) |
| PAGE | GET | /partner/support | apps/web/src/app/partner/(workspace)/support/page.tsx | (workspace) |
| API | GET | /partner/sw.js | apps/web/src/app/partner/sw.js/route.ts | — |
| PAGE | GET | /partner/targets | apps/web/src/app/partner/(workspace)/targets/page.tsx | (workspace) |
| PAGE | GET | /partner/toolkit | apps/web/src/app/partner/(workspace)/toolkit/page.tsx | (workspace) |
| PAGE | GET | /partner/training | apps/web/src/app/partner/(workspace)/training/page.tsx | (workspace) |
| PAGE | GET | /partner/transactions | apps/web/src/app/partner/(workspace)/transactions/page.tsx | (workspace) |
| PAGE | GET | /partner/verify/:partnerId | apps/web/src/app/partner/verify/[partnerId]/page.tsx | — |
| PAGE | GET | /partner/wallet | apps/web/src/app/partner/(workspace)/wallet/page.tsx | (workspace) |
| PAGE | GET | /partner/withdrawals | apps/web/src/app/partner/(workspace)/withdrawals/page.tsx | (workspace) |
| PAGE | GET | /partner/withdrawals/:withdrawalId | apps/web/src/app/partner/(workspace)/withdrawals/[withdrawalId]/page.tsx | (workspace) |
| PAGE | GET | /platform/roles | apps/web/src/app/(platform)/platform/roles/page.tsx | (platform) |
| PAGE | GET | /platform/support-access | apps/web/src/app/(platform)/platform/support-access/page.tsx | (platform) |
| PAGE | GET | /portal | apps/web/src/app/(portal)/portal/page.tsx | (portal) |
| PAGE | GET | /portal/:module | apps/web/src/app/(portal)/portal/[module]/page.tsx | (portal) |
| PAGE | GET | /portal/academics | apps/web/src/app/(portal)/portal/academics/page.tsx | (portal) |
| PAGE | GET | /portal/academics/calendar | apps/web/src/app/(portal)/portal/academics/calendar/page.tsx | (portal) |
| PAGE | GET | /portal/academics/classes/:classId | apps/web/src/app/(portal)/portal/academics/classes/[classId]/page.tsx | (portal) |
| PAGE | GET | /portal/academics/classrooms | apps/web/src/app/(portal)/portal/academics/classrooms/page.tsx | (portal) |
| PAGE | GET | /portal/academics/curriculum | apps/web/src/app/(portal)/portal/academics/curriculum/page.tsx | (portal) |
| PAGE | GET | /portal/academics/import | apps/web/src/app/(portal)/portal/academics/import/page.tsx | (portal) |
| PAGE | GET | /portal/academics/reports | apps/web/src/app/(portal)/portal/academics/reports/page.tsx | (portal) |
| PAGE | GET | /portal/academics/substitutes | apps/web/src/app/(portal)/portal/academics/substitutes/page.tsx | (portal) |
| PAGE | GET | /portal/academics/teachers | apps/web/src/app/(portal)/portal/academics/teachers/page.tsx | (portal) |
| PAGE | GET | /portal/academics/timetables | apps/web/src/app/(portal)/portal/academics/timetables/page.tsx | (portal) |
| PAGE | GET | /portal/academics/timetables/:timetableId | apps/web/src/app/(portal)/portal/academics/timetables/[timetableId]/page.tsx | (portal) |
| PAGE | GET | /portal/academics/timetables/daily | apps/web/src/app/(portal)/portal/academics/timetables/daily/page.tsx | (portal) |
| PAGE | GET | /portal/account/notifications | apps/web/src/app/(self-service)/portal/account/notifications/page.tsx | (self-service) |
| PAGE | GET | /portal/account/preferences | apps/web/src/app/(self-service)/portal/account/preferences/page.tsx | (self-service) |
| PAGE | GET | /portal/account/preferences/notifications | apps/web/src/app/(self-service)/portal/account/preferences/notifications/page.tsx | (self-service) |
| PAGE | GET | /portal/account/requests | apps/web/src/app/(self-service)/portal/account/requests/page.tsx | (self-service) |
| PAGE | GET | /portal/account/security | apps/web/src/app/(self-service)/portal/account/security/page.tsx | (self-service) |
| PAGE | GET | /portal/accounts | apps/web/src/app/(portal)/portal/accounts/page.tsx | (portal) |
| PAGE | GET | /portal/activity | apps/web/src/app/(portal)/portal/activity/page.tsx | (portal) |
| PAGE | GET | /portal/admissions | apps/web/src/app/(portal)/portal/admissions/page.tsx | (portal) |
| PAGE | GET | /portal/admissions/applications | apps/web/src/app/(portal)/portal/admissions/applications/page.tsx | (portal) |
| PAGE | GET | /portal/admissions/applications/:id | apps/web/src/app/(portal)/portal/admissions/applications/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/admissions/enquiries | apps/web/src/app/(portal)/portal/admissions/enquiries/page.tsx | (portal) |
| PAGE | GET | /portal/admissions/history | apps/web/src/app/(portal)/portal/admissions/history/page.tsx | (portal) |
| PAGE | GET | /portal/admissions/new | apps/web/src/app/(portal)/portal/admissions/new/page.tsx | (portal) |
| PAGE | GET | /portal/analytics | apps/web/src/app/(portal)/portal/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/academics | apps/web/src/app/(portal)/portal/analytics/academics/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/admissions | apps/web/src/app/(portal)/portal/analytics/admissions/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/attendance | apps/web/src/app/(portal)/portal/analytics/attendance/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/automation | apps/web/src/app/(portal)/portal/analytics/automation/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/branches | apps/web/src/app/(portal)/portal/analytics/branches/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/communication | apps/web/src/app/(portal)/portal/analytics/communication/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/dashboards | apps/web/src/app/(portal)/portal/analytics/dashboards/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/dashboards/:dashboardId | apps/web/src/app/(portal)/portal/analytics/dashboards/[dashboardId]/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/dashboards/:dashboardId/builder | apps/web/src/app/(portal)/portal/analytics/dashboards/[dashboardId]/builder/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/dashboards/new | apps/web/src/app/(portal)/portal/analytics/dashboards/new/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/finance | apps/web/src/app/(portal)/portal/analytics/finance/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/insights | apps/web/src/app/(portal)/portal/analytics/insights/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/lms | apps/web/src/app/(portal)/portal/analytics/lms/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/operations | apps/web/src/app/(portal)/portal/analytics/operations/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/payroll | apps/web/src/app/(portal)/portal/analytics/payroll/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/students | apps/web/src/app/(portal)/portal/analytics/students/page.tsx | (portal) |
| PAGE | GET | /portal/analytics/targets | apps/web/src/app/(portal)/portal/analytics/targets/page.tsx | (portal) |
| PAGE | GET | /portal/announcements | apps/web/src/app/(portal)/portal/announcements/page.tsx | (portal) |
| PAGE | GET | /portal/assets | apps/web/src/app/(portal)/portal/assets/page.tsx | (portal) |
| PAGE | GET | /portal/attendance | apps/web/src/app/(portal)/portal/attendance/page.tsx | (portal) |
| PAGE | GET | /portal/attendance-reports | apps/web/src/app/(portal)/portal/attendance-reports/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/corrections | apps/web/src/app/(portal)/portal/attendance/corrections/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/employees | apps/web/src/app/(portal)/portal/attendance/employees/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/import | apps/web/src/app/(portal)/portal/attendance/import/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/periods | apps/web/src/app/(portal)/portal/attendance/periods/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/policies | apps/web/src/app/(portal)/portal/attendance/policies/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/reports | apps/web/src/app/(portal)/portal/attendance/reports/page.tsx | (portal) |
| PAGE | GET | /portal/attendance/students/mark | apps/web/src/app/(portal)/portal/attendance/students/mark/page.tsx | (portal) |
| PAGE | GET | /portal/automation | apps/web/src/app/(portal)/portal/automation/page.tsx | (portal) |
| PAGE | GET | /portal/automation/analytics | apps/web/src/app/(portal)/portal/automation/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/automation/approvals | apps/web/src/app/(portal)/portal/automation/approvals/page.tsx | (portal) |
| PAGE | GET | /portal/automation/builder/:workflowId | apps/web/src/app/(portal)/portal/automation/builder/[workflowId]/page.tsx | (portal) |
| PAGE | GET | /portal/automation/executions | apps/web/src/app/(portal)/portal/automation/executions/page.tsx | (portal) |
| PAGE | GET | /portal/automation/executions/:executionId | apps/web/src/app/(portal)/portal/automation/executions/[executionId]/page.tsx | (portal) |
| PAGE | GET | /portal/automation/failed | apps/web/src/app/(portal)/portal/automation/failed/page.tsx | (portal) |
| PAGE | GET | /portal/automation/schedules | apps/web/src/app/(portal)/portal/automation/schedules/page.tsx | (portal) |
| PAGE | GET | /portal/automation/settings | apps/web/src/app/(portal)/portal/automation/settings/page.tsx | (portal) |
| PAGE | GET | /portal/automation/templates | apps/web/src/app/(portal)/portal/automation/templates/page.tsx | (portal) |
| PAGE | GET | /portal/automation/triggers | apps/web/src/app/(portal)/portal/automation/triggers/page.tsx | (portal) |
| PAGE | GET | /portal/automation/usage | apps/web/src/app/(portal)/portal/automation/usage/page.tsx | (portal) |
| PAGE | GET | /portal/automation/variables | apps/web/src/app/(portal)/portal/automation/variables/page.tsx | (portal) |
| PAGE | GET | /portal/automation/workflows | apps/web/src/app/(portal)/portal/automation/workflows/page.tsx | (portal) |
| PAGE | GET | /portal/automation/workflows/new | apps/web/src/app/(portal)/portal/automation/workflows/new/page.tsx | (portal) |
| PAGE | GET | /portal/billing | apps/web/src/app/(portal)/portal/billing/page.tsx | (portal) |
| PAGE | GET | /portal/calendar | apps/web/src/app/(portal)/portal/calendar/page.tsx | (portal) |
| PAGE | GET | /portal/certificates | apps/web/src/app/(portal)/portal/certificates/page.tsx | (portal) |
| PAGE | GET | /portal/classes | apps/web/src/app/(portal)/portal/classes/page.tsx | (portal) |
| PAGE | GET | /portal/communication | apps/web/src/app/(portal)/portal/communication/page.tsx | (portal) |
| PAGE | GET | /portal/communication/budgets | apps/web/src/app/(portal)/portal/communication/budgets/page.tsx | (portal) |
| PAGE | GET | /portal/communication/campaigns | apps/web/src/app/(portal)/portal/communication/campaigns/page.tsx | (portal) |
| PAGE | GET | /portal/communication/consent | apps/web/src/app/(portal)/portal/communication/consent/page.tsx | (portal) |
| PAGE | GET | /portal/communication/inbox | apps/web/src/app/(portal)/portal/communication/inbox/page.tsx | (portal) |
| PAGE | GET | /portal/communication/logs | apps/web/src/app/(portal)/portal/communication/logs/page.tsx | (portal) |
| PAGE | GET | /portal/communication/settings | apps/web/src/app/(portal)/portal/communication/settings/page.tsx | (portal) |
| PAGE | GET | /portal/communication/templates | apps/web/src/app/(portal)/portal/communication/templates/page.tsx | (portal) |
| PAGE | GET | /portal/dashboard | apps/web/src/app/(portal)/portal/dashboard/page.tsx | (portal) |
| PAGE | GET | /portal/departments | apps/web/src/app/(portal)/portal/departments/page.tsx | (portal) |
| PAGE | GET | /portal/designations | apps/web/src/app/(portal)/portal/designations/page.tsx | (portal) |
| PAGE | GET | /portal/discounts | apps/web/src/app/(portal)/portal/discounts/page.tsx | (portal) |
| PAGE | GET | /portal/employee | apps/web/src/app/(self-service)/portal/employee/page.tsx | (self-service) |
| PAGE | GET | /portal/employee-attendance | apps/web/src/app/(portal)/portal/employee-attendance/page.tsx | (portal) |
| PAGE | GET | /portal/employee/assets | apps/web/src/app/(self-service)/portal/employee/assets/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/attendance | apps/web/src/app/(self-service)/portal/employee/attendance/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/documents | apps/web/src/app/(self-service)/portal/employee/documents/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/leave | apps/web/src/app/(self-service)/portal/employee/leave/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/payslips | apps/web/src/app/(self-service)/portal/employee/payslips/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/profile | apps/web/src/app/(self-service)/portal/employee/profile/page.tsx | (self-service) |
| PAGE | GET | /portal/employee/tasks | apps/web/src/app/(self-service)/portal/employee/tasks/page.tsx | (self-service) |
| PAGE | GET | /portal/employees | apps/web/src/app/(portal)/portal/employees/page.tsx | (portal) |
| PAGE | GET | /portal/employees/:employeeId | apps/web/src/app/(portal)/portal/employees/[employeeId]/page.tsx | (portal) |
| PAGE | GET | /portal/employees/new | apps/web/src/app/(portal)/portal/employees/new/page.tsx | (portal) |
| PAGE | GET | /portal/exam-reports | apps/web/src/app/(portal)/portal/exam-reports/page.tsx | (portal) |
| PAGE | GET | /portal/examinations | apps/web/src/app/(portal)/portal/examinations/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/:examId | apps/web/src/app/(portal)/portal/examinations/[examId]/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/admit-cards | apps/web/src/app/(portal)/portal/examinations/admit-cards/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/analytics | apps/web/src/app/(portal)/portal/examinations/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/attendance | apps/web/src/app/(portal)/portal/examinations/attendance/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/corrections | apps/web/src/app/(portal)/portal/examinations/corrections/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/create | apps/web/src/app/(portal)/portal/examinations/create/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/eligibility | apps/web/src/app/(portal)/portal/examinations/eligibility/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/grading-scales | apps/web/src/app/(portal)/portal/examinations/grading-scales/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/halls | apps/web/src/app/(portal)/portal/examinations/halls/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/invigilators | apps/web/src/app/(portal)/portal/examinations/invigilators/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/marks-entry | apps/web/src/app/(portal)/portal/examinations/marks-entry/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/marks-import | apps/web/src/app/(portal)/portal/examinations/marks-import/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/marks-review | apps/web/src/app/(portal)/portal/examinations/marks-review/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/promotions | apps/web/src/app/(portal)/portal/examinations/promotions/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/rechecking | apps/web/src/app/(portal)/portal/examinations/rechecking/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/report-card-builder | apps/web/src/app/(portal)/portal/examinations/report-card-builder/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/report-card-templates | apps/web/src/app/(portal)/portal/examinations/report-card-templates/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/report-cards | apps/web/src/app/(portal)/portal/examinations/report-cards/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/reports | apps/web/src/app/(portal)/portal/examinations/reports/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/results | apps/web/src/app/(portal)/portal/examinations/results/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/results/approvals | apps/web/src/app/(portal)/portal/examinations/results/approvals/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/results/calculate | apps/web/src/app/(portal)/portal/examinations/results/calculate/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/results/publication | apps/web/src/app/(portal)/portal/examinations/results/publication/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/schedules | apps/web/src/app/(portal)/portal/examinations/schedules/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/schedules/builder | apps/web/src/app/(portal)/portal/examinations/schedules/builder/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/seating | apps/web/src/app/(portal)/portal/examinations/seating/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/settings | apps/web/src/app/(portal)/portal/examinations/settings/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/supplementary | apps/web/src/app/(portal)/portal/examinations/supplementary/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/terms | apps/web/src/app/(portal)/portal/examinations/terms/page.tsx | (portal) |
| PAGE | GET | /portal/examinations/types | apps/web/src/app/(portal)/portal/examinations/types/page.tsx | (portal) |
| PAGE | GET | /portal/expenses | apps/web/src/app/(portal)/portal/expenses/page.tsx | (portal) |
| PAGE | GET | /portal/fee-collection | apps/web/src/app/(portal)/portal/fee-collection/page.tsx | (portal) |
| PAGE | GET | /portal/fee-structure | apps/web/src/app/(portal)/portal/fee-structure/page.tsx | (portal) |
| PAGE | GET | /portal/finance | apps/web/src/app/(portal)/portal/finance/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting | apps/web/src/app/(portal)/portal/finance/accounting/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/chart-of-accounts | apps/web/src/app/(portal)/portal/finance/accounting/chart-of-accounts/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/financial-years | apps/web/src/app/(portal)/portal/finance/accounting/financial-years/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/journals | apps/web/src/app/(portal)/portal/finance/accounting/journals/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/ledger | apps/web/src/app/(portal)/portal/finance/accounting/ledger/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/period-closing | apps/web/src/app/(portal)/portal/finance/accounting/period-closing/page.tsx | (portal) |
| PAGE | GET | /portal/finance/accounting/trial-balance | apps/web/src/app/(portal)/portal/finance/accounting/trial-balance/page.tsx | (portal) |
| PAGE | GET | /portal/finance/bankbook | apps/web/src/app/(portal)/portal/finance/bankbook/page.tsx | (portal) |
| PAGE | GET | /portal/finance/budgets | apps/web/src/app/(portal)/portal/finance/budgets/page.tsx | (portal) |
| PAGE | GET | /portal/finance/cashbook | apps/web/src/app/(portal)/portal/finance/cashbook/page.tsx | (portal) |
| PAGE | GET | /portal/finance/expenses | apps/web/src/app/(portal)/portal/finance/expenses/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees | apps/web/src/app/(portal)/portal/finance/fees/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/assignments | apps/web/src/app/(portal)/portal/finance/fees/assignments/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/categories | apps/web/src/app/(portal)/portal/finance/fees/categories/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/collect | apps/web/src/app/(portal)/portal/finance/fees/collect/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/discounts | apps/web/src/app/(portal)/portal/finance/fees/discounts/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/installments | apps/web/src/app/(portal)/portal/finance/fees/installments/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/invoices | apps/web/src/app/(portal)/portal/finance/fees/invoices/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/outstanding | apps/web/src/app/(portal)/portal/finance/fees/outstanding/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/receipts | apps/web/src/app/(portal)/portal/finance/fees/receipts/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/refunds | apps/web/src/app/(portal)/portal/finance/fees/refunds/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/reminders | apps/web/src/app/(portal)/portal/finance/fees/reminders/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/scholarships | apps/web/src/app/(portal)/portal/finance/fees/scholarships/page.tsx | (portal) |
| PAGE | GET | /portal/finance/fees/structures | apps/web/src/app/(portal)/portal/finance/fees/structures/page.tsx | (portal) |
| PAGE | GET | /portal/finance/income | apps/web/src/app/(portal)/portal/finance/income/page.tsx | (portal) |
| PAGE | GET | /portal/finance/payables | apps/web/src/app/(portal)/portal/finance/payables/page.tsx | (portal) |
| PAGE | GET | /portal/finance/reconciliation | apps/web/src/app/(portal)/portal/finance/reconciliation/page.tsx | (portal) |
| PAGE | GET | /portal/finance/reports | apps/web/src/app/(portal)/portal/finance/reports/page.tsx | (portal) |
| PAGE | GET | /portal/finance/settings | apps/web/src/app/(portal)/portal/finance/settings/page.tsx | (portal) |
| PAGE | GET | /portal/finance/vendors | apps/web/src/app/(portal)/portal/finance/vendors/page.tsx | (portal) |
| PAGE | GET | /portal/financial-reports | apps/web/src/app/(portal)/portal/financial-reports/page.tsx | (portal) |
| PAGE | GET | /portal/front-office | apps/web/src/app/(portal)/portal/front-office/page.tsx | (portal) |
| PAGE | GET | /portal/grading | apps/web/src/app/(portal)/portal/grading/page.tsx | (portal) |
| PAGE | GET | /portal/guardians | apps/web/src/app/(portal)/portal/guardians/page.tsx | (portal) |
| PAGE | GET | /portal/guardians/:guardianId | apps/web/src/app/(portal)/portal/guardians/[guardianId]/page.tsx | (portal) |
| PAGE | GET | /portal/homework | apps/web/src/app/(portal)/portal/homework/page.tsx | (portal) |
| PAGE | GET | /portal/hostel | apps/web/src/app/(portal)/portal/hostel/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/attendance | apps/web/src/app/(portal)/portal/hostel/attendance/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/gate-passes | apps/web/src/app/(portal)/portal/hostel/gate-passes/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/hostels | apps/web/src/app/(portal)/portal/hostel/hostels/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/leave | apps/web/src/app/(portal)/portal/hostel/leave/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/residents | apps/web/src/app/(portal)/portal/hostel/residents/page.tsx | (portal) |
| PAGE | GET | /portal/hostel/rooms | apps/web/src/app/(portal)/portal/hostel/rooms/page.tsx | (portal) |
| PAGE | GET | /portal/hr | apps/web/src/app/(portal)/portal/hr/page.tsx | (portal) |
| PAGE | GET | /portal/hr/certificates | apps/web/src/app/(portal)/portal/hr/certificates/page.tsx | (portal) |
| PAGE | GET | /portal/hr/compensation | apps/web/src/app/(portal)/portal/hr/compensation/page.tsx | (portal) |
| PAGE | GET | /portal/hr/contracts | apps/web/src/app/(portal)/portal/hr/contracts/page.tsx | (portal) |
| PAGE | GET | /portal/hr/departments | apps/web/src/app/(portal)/portal/hr/departments/page.tsx | (portal) |
| PAGE | GET | /portal/hr/designations | apps/web/src/app/(portal)/portal/hr/designations/page.tsx | (portal) |
| PAGE | GET | /portal/hr/exports | apps/web/src/app/(portal)/portal/hr/exports/page.tsx | (portal) |
| PAGE | GET | /portal/hr/id-cards | apps/web/src/app/(portal)/portal/hr/id-cards/page.tsx | (portal) |
| PAGE | GET | /portal/hr/import | apps/web/src/app/(portal)/portal/hr/import/page.tsx | (portal) |
| PAGE | GET | /portal/hr/onboarding | apps/web/src/app/(portal)/portal/hr/onboarding/page.tsx | (portal) |
| PAGE | GET | /portal/hr/organization-chart | apps/web/src/app/(portal)/portal/hr/organization-chart/page.tsx | (portal) |
| PAGE | GET | /portal/hr/performance | apps/web/src/app/(portal)/portal/hr/performance/page.tsx | (portal) |
| PAGE | GET | /portal/hr/promotions | apps/web/src/app/(portal)/portal/hr/promotions/page.tsx | (portal) |
| PAGE | GET | /portal/hr/recruitment | apps/web/src/app/(portal)/portal/hr/recruitment/page.tsx | (portal) |
| PAGE | GET | /portal/hr/reports | apps/web/src/app/(portal)/portal/hr/reports/page.tsx | (portal) |
| PAGE | GET | /portal/hr/salary-structures | apps/web/src/app/(portal)/portal/hr/salary-structures/page.tsx | (portal) |
| PAGE | GET | /portal/hr/separation | apps/web/src/app/(portal)/portal/hr/separation/page.tsx | (portal) |
| PAGE | GET | /portal/hr/settings | apps/web/src/app/(portal)/portal/hr/settings/page.tsx | (portal) |
| PAGE | GET | /portal/hr/training | apps/web/src/app/(portal)/portal/hr/training/page.tsx | (portal) |
| PAGE | GET | /portal/hr/transfers | apps/web/src/app/(portal)/portal/hr/transfers/page.tsx | (portal) |
| PAGE | GET | /portal/id-cards | apps/web/src/app/(portal)/portal/id-cards/page.tsx | (portal) |
| PAGE | GET | /portal/income | apps/web/src/app/(portal)/portal/income/page.tsx | (portal) |
| PAGE | GET | /portal/inventory | apps/web/src/app/(portal)/portal/inventory/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/expiry | apps/web/src/app/(portal)/portal/inventory/expiry/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/issues | apps/web/src/app/(portal)/portal/inventory/issues/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/items | apps/web/src/app/(portal)/portal/inventory/items/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/stock | apps/web/src/app/(portal)/portal/inventory/stock/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/stocktakes | apps/web/src/app/(portal)/portal/inventory/stocktakes/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/transfers | apps/web/src/app/(portal)/portal/inventory/transfers/page.tsx | (portal) |
| PAGE | GET | /portal/inventory/warehouses | apps/web/src/app/(portal)/portal/inventory/warehouses/page.tsx | (portal) |
| PAGE | GET | /portal/learning-materials | apps/web/src/app/(portal)/portal/learning-materials/page.tsx | (portal) |
| PAGE | GET | /portal/leave | apps/web/src/app/(portal)/portal/leave/page.tsx | (portal) |
| PAGE | GET | /portal/leave/apply | apps/web/src/app/(portal)/portal/leave/apply/page.tsx | (portal) |
| PAGE | GET | /portal/library | apps/web/src/app/(portal)/portal/library/page.tsx | (portal) |
| PAGE | GET | /portal/library/acquisition | apps/web/src/app/(portal)/portal/library/acquisition/page.tsx | (portal) |
| PAGE | GET | /portal/library/barcodes | apps/web/src/app/(portal)/portal/library/barcodes/page.tsx | (portal) |
| PAGE | GET | /portal/library/catalog | apps/web/src/app/(portal)/portal/library/catalog/page.tsx | (portal) |
| PAGE | GET | /portal/library/catalog/:titleId | apps/web/src/app/(portal)/portal/library/catalog/[titleId]/page.tsx | (portal) |
| PAGE | GET | /portal/library/categories | apps/web/src/app/(portal)/portal/library/categories/page.tsx | (portal) |
| PAGE | GET | /portal/library/copies | apps/web/src/app/(portal)/portal/library/copies/page.tsx | (portal) |
| PAGE | GET | /portal/library/fines | apps/web/src/app/(portal)/portal/library/fines/page.tsx | (portal) |
| PAGE | GET | /portal/library/issue | apps/web/src/app/(portal)/portal/library/issue/page.tsx | (portal) |
| PAGE | GET | /portal/library/locations | apps/web/src/app/(portal)/portal/library/locations/page.tsx | (portal) |
| PAGE | GET | /portal/library/lost-damaged | apps/web/src/app/(portal)/portal/library/lost-damaged/page.tsx | (portal) |
| PAGE | GET | /portal/library/members | apps/web/src/app/(portal)/portal/library/members/page.tsx | (portal) |
| PAGE | GET | /portal/library/overdue | apps/web/src/app/(portal)/portal/library/overdue/page.tsx | (portal) |
| PAGE | GET | /portal/library/policies | apps/web/src/app/(portal)/portal/library/policies/page.tsx | (portal) |
| PAGE | GET | /portal/library/reports | apps/web/src/app/(portal)/portal/library/reports/page.tsx | (portal) |
| PAGE | GET | /portal/library/reservations | apps/web/src/app/(portal)/portal/library/reservations/page.tsx | (portal) |
| PAGE | GET | /portal/library/stock-verification | apps/web/src/app/(portal)/portal/library/stock-verification/page.tsx | (portal) |
| PAGE | GET | /portal/lms | apps/web/src/app/(portal)/portal/lms/page.tsx | (portal) |
| PAGE | GET | /portal/lms/analytics | apps/web/src/app/(portal)/portal/lms/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/lms/assignments | apps/web/src/app/(portal)/portal/lms/assignments/page.tsx | (portal) |
| PAGE | GET | /portal/lms/assignments/:id | apps/web/src/app/(portal)/portal/lms/assignments/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/lms/calendar | apps/web/src/app/(portal)/portal/lms/calendar/page.tsx | (portal) |
| PAGE | GET | /portal/lms/classrooms | apps/web/src/app/(portal)/portal/lms/classrooms/page.tsx | (portal) |
| PAGE | GET | /portal/lms/courses | apps/web/src/app/(portal)/portal/lms/courses/page.tsx | (portal) |
| PAGE | GET | /portal/lms/courses/:id | apps/web/src/app/(portal)/portal/lms/courses/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/lms/discussions | apps/web/src/app/(portal)/portal/lms/discussions/page.tsx | (portal) |
| PAGE | GET | /portal/lms/grading | apps/web/src/app/(portal)/portal/lms/grading/page.tsx | (portal) |
| PAGE | GET | /portal/lms/homework | apps/web/src/app/(portal)/portal/lms/homework/page.tsx | (portal) |
| PAGE | GET | /portal/lms/lesson-plans | apps/web/src/app/(portal)/portal/lms/lesson-plans/page.tsx | (portal) |
| PAGE | GET | /portal/lms/lessons | apps/web/src/app/(portal)/portal/lms/lessons/page.tsx | (portal) |
| PAGE | GET | /portal/lms/lessons/:id | apps/web/src/app/(portal)/portal/lms/lessons/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/lms/materials | apps/web/src/app/(portal)/portal/lms/materials/page.tsx | (portal) |
| PAGE | GET | /portal/lms/progress | apps/web/src/app/(portal)/portal/lms/progress/page.tsx | (portal) |
| PAGE | GET | /portal/lms/question-bank | apps/web/src/app/(portal)/portal/lms/question-bank/page.tsx | (portal) |
| PAGE | GET | /portal/lms/quiz-results | apps/web/src/app/(portal)/portal/lms/quiz-results/page.tsx | (portal) |
| PAGE | GET | /portal/lms/quizzes | apps/web/src/app/(portal)/portal/lms/quizzes/page.tsx | (portal) |
| PAGE | GET | /portal/lms/quizzes/:id/attempt | apps/web/src/app/(portal)/portal/lms/quizzes/[id]/attempt/page.tsx | (portal) |
| PAGE | GET | /portal/lms/reports | apps/web/src/app/(portal)/portal/lms/reports/page.tsx | (portal) |
| PAGE | GET | /portal/lms/submissions | apps/web/src/app/(portal)/portal/lms/submissions/page.tsx | (portal) |
| PAGE | GET | /portal/lms/syllabus | apps/web/src/app/(portal)/portal/lms/syllabus/page.tsx | (portal) |
| PAGE | GET | /portal/marks-entry | apps/web/src/app/(portal)/portal/marks-entry/page.tsx | (portal) |
| PAGE | GET | /portal/messages | apps/web/src/app/(portal)/portal/messages/page.tsx | (portal) |
| PAGE | GET | /portal/notifications | apps/web/src/app/(portal)/portal/notifications/page.tsx | (portal) |
| PAGE | GET | /portal/operations | apps/web/src/app/(portal)/portal/operations/page.tsx | (portal) |
| PAGE | GET | /portal/outstanding-fees | apps/web/src/app/(portal)/portal/outstanding-fees/page.tsx | (portal) |
| PAGE | GET | /portal/parent | apps/web/src/app/(self-service)/portal/parent/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/academics | apps/web/src/app/(self-service)/portal/parent/academics/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/announcements | apps/web/src/app/(self-service)/portal/parent/announcements/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/attendance | apps/web/src/app/(self-service)/portal/parent/attendance/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/calendar | apps/web/src/app/(self-service)/portal/parent/calendar/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/children | apps/web/src/app/(self-service)/portal/parent/children/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/documents | apps/web/src/app/(self-service)/portal/parent/documents/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/examinations | apps/web/src/app/(self-service)/portal/parent/examinations/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/fees | apps/web/src/app/(self-service)/portal/parent/fees/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/help | apps/web/src/app/(self-service)/portal/parent/help/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/homework | apps/web/src/app/(self-service)/portal/parent/homework/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/hostel | apps/web/src/app/(self-service)/portal/parent/hostel/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/learning | apps/web/src/app/(self-service)/portal/parent/learning/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/leave | apps/web/src/app/(self-service)/portal/parent/leave/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/library | apps/web/src/app/(self-service)/portal/parent/library/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/meetings | apps/web/src/app/(self-service)/portal/parent/meetings/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/messages | apps/web/src/app/(self-service)/portal/parent/messages/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/payments | apps/web/src/app/(self-service)/portal/parent/payments/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/profile | apps/web/src/app/(self-service)/portal/parent/profile/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/settings | apps/web/src/app/(self-service)/portal/parent/settings/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/subjects | apps/web/src/app/(self-service)/portal/parent/subjects/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/timetable | apps/web/src/app/(self-service)/portal/parent/timetable/page.tsx | (self-service) |
| PAGE | GET | /portal/parent/transport | apps/web/src/app/(self-service)/portal/parent/transport/page.tsx | (self-service) |
| PAGE | GET | /portal/payroll | apps/web/src/app/(portal)/portal/payroll/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/adjustments | apps/web/src/app/(portal)/portal/payroll/adjustments/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/advances | apps/web/src/app/(portal)/portal/payroll/advances/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/approvals | apps/web/src/app/(portal)/portal/payroll/approvals/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/final-settlements | apps/web/src/app/(portal)/portal/payroll/final-settlements/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/loans | apps/web/src/app/(portal)/portal/payroll/loans/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/payments | apps/web/src/app/(portal)/portal/payroll/payments/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/payslips | apps/web/src/app/(portal)/portal/payroll/payslips/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/periods | apps/web/src/app/(portal)/portal/payroll/periods/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/process | apps/web/src/app/(portal)/portal/payroll/process/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/reports | apps/web/src/app/(portal)/portal/payroll/reports/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/runs | apps/web/src/app/(portal)/portal/payroll/runs/page.tsx | (portal) |
| PAGE | GET | /portal/payroll/settings | apps/web/src/app/(portal)/portal/payroll/settings/page.tsx | (portal) |
| PAGE | GET | /portal/procurement | apps/web/src/app/(portal)/portal/procurement/page.tsx | (portal) |
| PAGE | GET | /portal/promotion | apps/web/src/app/(portal)/portal/promotion/page.tsx | (portal) |
| PAGE | GET | /portal/report-cards | apps/web/src/app/(portal)/portal/report-cards/page.tsx | (portal) |
| PAGE | GET | /portal/reports | apps/web/src/app/(portal)/portal/reports/page.tsx | (portal) |
| PAGE | GET | /portal/reports/builder/:reportId | apps/web/src/app/(portal)/portal/reports/builder/[reportId]/page.tsx | (portal) |
| PAGE | GET | /portal/reports/executions | apps/web/src/app/(portal)/portal/reports/executions/page.tsx | (portal) |
| PAGE | GET | /portal/reports/exports | apps/web/src/app/(portal)/portal/reports/exports/page.tsx | (portal) |
| PAGE | GET | /portal/reports/saved | apps/web/src/app/(portal)/portal/reports/saved/page.tsx | (portal) |
| PAGE | GET | /portal/reports/scheduled | apps/web/src/app/(portal)/portal/reports/scheduled/page.tsx | (portal) |
| PAGE | GET | /portal/reports/settings | apps/web/src/app/(portal)/portal/reports/settings/page.tsx | (portal) |
| PAGE | GET | /portal/reports/templates | apps/web/src/app/(portal)/portal/reports/templates/page.tsx | (portal) |
| PAGE | GET | /portal/results | apps/web/src/app/(portal)/portal/results/page.tsx | (portal) |
| PAGE | GET | /portal/search | apps/web/src/app/(portal)/portal/search/page.tsx | (portal) |
| PAGE | GET | /portal/sections | apps/web/src/app/(portal)/portal/sections/page.tsx | (portal) |
| PAGE | GET | /portal/self-service | apps/web/src/app/(self-service)/portal/self-service/page.tsx | (self-service) |
| PAGE | GET | /portal/settings | apps/web/src/app/(portal)/portal/settings/page.tsx | (portal) |
| PAGE | GET | /portal/settings/academic-sessions | apps/web/src/app/(portal)/portal/settings/academic-sessions/page.tsx | (portal) |
| PAGE | GET | /portal/settings/branches | apps/web/src/app/(portal)/portal/settings/branches/page.tsx | (portal) |
| PAGE | GET | /portal/settings/branding | apps/web/src/app/(portal)/portal/settings/branding/page.tsx | (portal) |
| PAGE | GET | /portal/settings/domains | apps/web/src/app/(portal)/portal/settings/domains/page.tsx | (portal) |
| PAGE | GET | /portal/settings/domains/:domainId | apps/web/src/app/(portal)/portal/settings/domains/[domainId]/page.tsx | (portal) |
| PAGE | GET | /portal/settings/domains/connect | apps/web/src/app/(portal)/portal/settings/domains/connect/page.tsx | (portal) |
| PAGE | GET | /portal/settings/general | apps/web/src/app/(portal)/portal/settings/general/page.tsx | (portal) |
| PAGE | GET | /portal/settings/mobile | apps/web/src/app/(portal)/portal/settings/mobile/page.tsx | (portal) |
| PAGE | GET | /portal/settings/mobile-app | apps/web/src/app/(portal)/portal/settings/mobile-app/page.tsx | (portal) |
| PAGE | GET | /portal/settings/notifications | apps/web/src/app/(portal)/portal/settings/notifications/page.tsx | (portal) |
| PAGE | GET | /portal/settings/permissions | apps/web/src/app/(portal)/portal/settings/permissions/page.tsx | (portal) |
| PAGE | GET | /portal/settings/preferences | apps/web/src/app/(portal)/portal/settings/preferences/page.tsx | (portal) |
| PAGE | GET | /portal/settings/roles | apps/web/src/app/(portal)/portal/settings/roles/page.tsx | (portal) |
| PAGE | GET | /portal/settings/school | apps/web/src/app/(portal)/portal/settings/school/page.tsx | (portal) |
| PAGE | GET | /portal/settings/security | apps/web/src/app/(portal)/portal/settings/security/page.tsx | (portal) |
| PAGE | GET | /portal/settings/users | apps/web/src/app/(portal)/portal/settings/users/page.tsx | (portal) |
| PAGE | GET | /portal/settings/users/:userId | apps/web/src/app/(portal)/portal/settings/users/[userId]/page.tsx | (portal) |
| PAGE | GET | /portal/settings/users/invite | apps/web/src/app/(portal)/portal/settings/users/invite/page.tsx | (portal) |
| PAGE | GET | /portal/setup | apps/web/src/app/(portal)/portal/setup/page.tsx | (portal) |
| PAGE | GET | /portal/staff-attendance | apps/web/src/app/(portal)/portal/staff-attendance/page.tsx | (portal) |
| PAGE | GET | /portal/staff/requests | apps/web/src/app/(self-service)/portal/staff/requests/page.tsx | (self-service) |
| PAGE | GET | /portal/student | apps/web/src/app/(self-service)/portal/student/page.tsx | (self-service) |
| PAGE | GET | /portal/student/attendance | apps/web/src/app/(self-service)/portal/student/attendance/page.tsx | (self-service) |
| PAGE | GET | /portal/student/calendar | apps/web/src/app/(self-service)/portal/student/calendar/page.tsx | (self-service) |
| PAGE | GET | /portal/student/documents | apps/web/src/app/(self-service)/portal/student/documents/page.tsx | (self-service) |
| PAGE | GET | /portal/student/examinations | apps/web/src/app/(self-service)/portal/student/examinations/page.tsx | (self-service) |
| PAGE | GET | /portal/student/fees | apps/web/src/app/(self-service)/portal/student/fees/page.tsx | (self-service) |
| PAGE | GET | /portal/student/help | apps/web/src/app/(self-service)/portal/student/help/page.tsx | (self-service) |
| PAGE | GET | /portal/student/homework | apps/web/src/app/(self-service)/portal/student/homework/page.tsx | (self-service) |
| PAGE | GET | /portal/student/hostel | apps/web/src/app/(self-service)/portal/student/hostel/page.tsx | (self-service) |
| PAGE | GET | /portal/student/learning | apps/web/src/app/(self-service)/portal/student/learning/page.tsx | (self-service) |
| PAGE | GET | /portal/student/learning/lessons/:lessonId | apps/web/src/app/(self-service)/portal/student/learning/lessons/[lessonId]/page.tsx | (self-service) |
| PAGE | GET | /portal/student/library | apps/web/src/app/(self-service)/portal/student/library/page.tsx | (self-service) |
| PAGE | GET | /portal/student/profile | apps/web/src/app/(self-service)/portal/student/profile/page.tsx | (self-service) |
| PAGE | GET | /portal/student/quizzes | apps/web/src/app/(self-service)/portal/student/quizzes/page.tsx | (self-service) |
| PAGE | GET | /portal/student/results | apps/web/src/app/(self-service)/portal/student/results/page.tsx | (self-service) |
| PAGE | GET | /portal/student/settings | apps/web/src/app/(self-service)/portal/student/settings/page.tsx | (self-service) |
| PAGE | GET | /portal/student/subjects | apps/web/src/app/(self-service)/portal/student/subjects/page.tsx | (self-service) |
| PAGE | GET | /portal/student/subjects/:subjectId | apps/web/src/app/(self-service)/portal/student/subjects/[subjectId]/page.tsx | (self-service) |
| PAGE | GET | /portal/student/timetable | apps/web/src/app/(self-service)/portal/student/timetable/page.tsx | (self-service) |
| PAGE | GET | /portal/student/transport | apps/web/src/app/(self-service)/portal/student/transport/page.tsx | (self-service) |
| PAGE | GET | /portal/students | apps/web/src/app/(portal)/portal/students/page.tsx | (portal) |
| PAGE | GET | /portal/students/:studentId | apps/web/src/app/(portal)/portal/students/[studentId]/page.tsx | (portal) |
| PAGE | GET | /portal/students/:studentId/edit | apps/web/src/app/(portal)/portal/students/[studentId]/edit/page.tsx | (portal) |
| PAGE | GET | /portal/students/certificates | apps/web/src/app/(portal)/portal/students/certificates/page.tsx | (portal) |
| PAGE | GET | /portal/students/exports | apps/web/src/app/(portal)/portal/students/exports/page.tsx | (portal) |
| PAGE | GET | /portal/students/id-cards | apps/web/src/app/(portal)/portal/students/id-cards/page.tsx | (portal) |
| PAGE | GET | /portal/students/import | apps/web/src/app/(portal)/portal/students/import/page.tsx | (portal) |
| PAGE | GET | /portal/students/new | apps/web/src/app/(portal)/portal/students/new/page.tsx | (portal) |
| PAGE | GET | /portal/students/promotions | apps/web/src/app/(portal)/portal/students/promotions/page.tsx | (portal) |
| PAGE | GET | /portal/students/reports | apps/web/src/app/(portal)/portal/students/reports/page.tsx | (portal) |
| PAGE | GET | /portal/students/settings | apps/web/src/app/(portal)/portal/students/settings/page.tsx | (portal) |
| PAGE | GET | /portal/students/transfers | apps/web/src/app/(portal)/portal/students/transfers/page.tsx | (portal) |
| PAGE | GET | /portal/students/withdrawals | apps/web/src/app/(portal)/portal/students/withdrawals/page.tsx | (portal) |
| PAGE | GET | /portal/subjects | apps/web/src/app/(portal)/portal/subjects/page.tsx | (portal) |
| PAGE | GET | /portal/support | apps/web/src/app/(portal)/portal/support/page.tsx | (portal) |
| PAGE | GET | /portal/support/tickets/:ticketId | apps/web/src/app/(portal)/portal/support/tickets/[ticketId]/page.tsx | (portal) |
| PAGE | GET | /portal/support/tickets/new | apps/web/src/app/(portal)/portal/support/tickets/new/page.tsx | (portal) |
| PAGE | GET | /portal/tasks | apps/web/src/app/(portal)/portal/tasks/page.tsx | (portal) |
| PAGE | GET | /portal/teacher | apps/web/src/app/(portal)/portal/teacher/page.tsx | (portal) |
| PAGE | GET | /portal/teacher-attendance | apps/web/src/app/(portal)/portal/teacher-attendance/page.tsx | (portal) |
| PAGE | GET | /portal/teacher-workspace | apps/web/src/app/(portal)/portal/teacher-workspace/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/analytics | apps/web/src/app/(portal)/portal/teacher/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/announcements | apps/web/src/app/(portal)/portal/teacher/announcements/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/attendance | apps/web/src/app/(portal)/portal/teacher/attendance/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/class-teacher | apps/web/src/app/(portal)/portal/teacher/class-teacher/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/classes | apps/web/src/app/(portal)/portal/teacher/classes/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/classes/:id | apps/web/src/app/(portal)/portal/teacher/classes/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/examinations | apps/web/src/app/(portal)/portal/teacher/examinations/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/homework | apps/web/src/app/(portal)/portal/teacher/homework/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/lesson-plans | apps/web/src/app/(portal)/portal/teacher/lesson-plans/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/marks | apps/web/src/app/(portal)/portal/teacher/marks/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/meetings | apps/web/src/app/(portal)/portal/teacher/meetings/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/messages | apps/web/src/app/(portal)/portal/teacher/messages/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/schedule | apps/web/src/app/(portal)/portal/teacher/schedule/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/search | apps/web/src/app/(portal)/portal/teacher/search/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/students | apps/web/src/app/(portal)/portal/teacher/students/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/students/:id | apps/web/src/app/(portal)/portal/teacher/students/[id]/page.tsx | (portal) |
| PAGE | GET | /portal/teacher/tasks | apps/web/src/app/(portal)/portal/teacher/tasks/page.tsx | (portal) |
| PAGE | GET | /portal/teachers | apps/web/src/app/(portal)/portal/teachers/page.tsx | (portal) |
| PAGE | GET | /portal/timetable | apps/web/src/app/(portal)/portal/timetable/page.tsx | (portal) |
| PAGE | GET | /portal/transfers | apps/web/src/app/(portal)/portal/transfers/page.tsx | (portal) |
| PAGE | GET | /portal/transport | apps/web/src/app/(portal)/portal/transport/page.tsx | (portal) |
| PAGE | GET | /portal/transport/allocations | apps/web/src/app/(portal)/portal/transport/allocations/page.tsx | (portal) |
| PAGE | GET | /portal/transport/driver | apps/web/src/app/(portal)/portal/transport/driver/page.tsx | (portal) |
| PAGE | GET | /portal/transport/routes | apps/web/src/app/(portal)/portal/transport/routes/page.tsx | (portal) |
| PAGE | GET | /portal/transport/trips | apps/web/src/app/(portal)/portal/transport/trips/page.tsx | (portal) |
| PAGE | GET | /portal/transport/vehicles | apps/web/src/app/(portal)/portal/transport/vehicles/page.tsx | (portal) |
| PAGE | GET | /portal/website | apps/web/src/app/(portal)/portal/website/page.tsx | (portal) |
| PAGE | GET | /portal/website/analytics | apps/web/src/app/(portal)/portal/website/analytics/page.tsx | (portal) |
| PAGE | GET | /portal/website/appearance | apps/web/src/app/(portal)/portal/website/appearance/page.tsx | (portal) |
| PAGE | GET | /portal/website/builder | apps/web/src/app/(portal)/portal/website/builder/page.tsx | (portal) |
| PAGE | GET | /portal/website/builder/:pageId | apps/web/src/app/(portal)/portal/website/builder/[pageId]/page.tsx | (portal) |
| PAGE | GET | /portal/website/cms/*section? | apps/web/src/app/(portal)/portal/website/cms/[[...section]]/page.tsx | (portal) |
| PAGE | GET | /portal/website/domains | apps/web/src/app/(portal)/portal/website/domains/page.tsx | (portal) |
| PAGE | GET | /portal/website/media | apps/web/src/app/(portal)/portal/website/media/page.tsx | (portal) |
| PAGE | GET | /portal/website/navigation | apps/web/src/app/(portal)/portal/website/navigation/page.tsx | (portal) |
| PAGE | GET | /portal/website/pages | apps/web/src/app/(portal)/portal/website/pages/page.tsx | (portal) |
| PAGE | GET | /portal/website/preview | apps/web/src/app/(portal)/portal/website/preview/page.tsx | (portal) |
| PAGE | GET | /portal/website/publishing | apps/web/src/app/(portal)/portal/website/publishing/page.tsx | (portal) |
| PAGE | GET | /portal/website/seo/*slug? | apps/web/src/app/(portal)/portal/website/seo/[[...slug]]/page.tsx | (portal) |
| PAGE | GET | /portal/website/setup | apps/web/src/app/(portal)/portal/website/setup/page.tsx | (portal) |
| PAGE | GET | /portal/website/templates | apps/web/src/app/(portal)/portal/website/templates/page.tsx | (portal) |
| PAGE | GET | /portal/website/versions/*slug? | apps/web/src/app/(portal)/portal/website/versions/[[...slug]]/page.tsx | (portal) |
| PAGE | GET | /preview/website/:token | apps/web/src/app/preview/website/[token]/page.tsx | — |
| PAGE | GET | /pricing | apps/web/src/app/(marketing)/pricing/page.tsx | (marketing) |
| PAGE | GET | /privacy | apps/web/src/app/(marketing)/privacy/page.tsx | (marketing) |
| PAGE | GET | /privacy-policy | apps/web/src/app/(marketing)/privacy-policy/page.tsx | (marketing) |
| PAGE | GET | /product | apps/web/src/app/(marketing)/product/page.tsx | (marketing) |
| PAGE | GET | /products/analytics | apps/web/src/app/(marketing)/products/analytics/page.tsx | (marketing) |
| PAGE | GET | /products/attendance | apps/web/src/app/(marketing)/products/attendance/page.tsx | (marketing) |
| PAGE | GET | /products/automation | apps/web/src/app/(marketing)/products/automation/page.tsx | (marketing) |
| PAGE | GET | /products/examinations | apps/web/src/app/(marketing)/products/examinations/page.tsx | (marketing) |
| PAGE | GET | /products/finance | apps/web/src/app/(marketing)/products/finance/page.tsx | (marketing) |
| PAGE | GET | /products/hr-payroll | apps/web/src/app/(marketing)/products/hr-payroll/page.tsx | (marketing) |
| PAGE | GET | /products/lms | apps/web/src/app/(marketing)/products/lms/page.tsx | (marketing) |
| PAGE | GET | /products/mobile-apps | apps/web/src/app/(marketing)/products/mobile-apps/page.tsx | (marketing) |
| PAGE | GET | /products/school-erp | apps/web/src/app/(marketing)/products/school-erp/page.tsx | (marketing) |
| PAGE | GET | /products/website-builder | apps/web/src/app/(marketing)/products/website-builder/page.tsx | (marketing) |
| PAGE | GET | /refund-policy | apps/web/src/app/(marketing)/refund-policy/page.tsx | (marketing) |
| PAGE | GET | /resources | apps/web/src/app/(marketing)/resources/page.tsx | (marketing) |
| PAGE | GET | /resources/:slug | apps/web/src/app/(marketing)/resources/[slug]/page.tsx | (marketing) |
| PAGE | GET | /roadmap | apps/web/src/app/(marketing)/roadmap/page.tsx | (marketing) |
| API | GET | /robots.txt | apps/web/src/app/robots.txt/route.ts | — |
| PAGE | GET | /security | apps/web/src/app/(marketing)/security/page.tsx | (marketing) |
| PAGE | GET | /settings/access | apps/web/src/app/(portal)/settings/access/page.tsx | (portal) |
| PAGE | GET | /settings/access/overrides | apps/web/src/app/(portal)/settings/access/overrides/page.tsx | (portal) |
| PAGE | GET | /settings/access/reviews | apps/web/src/app/(portal)/settings/access/reviews/page.tsx | (portal) |
| PAGE | GET | /settings/domains | apps/web/src/app/(portal)/settings/domains/page.tsx | (portal) |
| PAGE | GET | /settings/domains/:domainId | apps/web/src/app/(portal)/settings/domains/[domainId]/page.tsx | (portal) |
| PAGE | GET | /settings/domains/connect | apps/web/src/app/(portal)/settings/domains/connect/page.tsx | (portal) |
| API | GET | /sitemap.xml | apps/web/src/app/sitemap.xml/route.ts | — |
| PAGE | GET | /sites/:schoolSlug/*path? | apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx | (sites) |
| PAGE | GET | /solutions/school-groups | apps/web/src/app/(marketing)/solutions/school-groups/page.tsx | (marketing) |
| PAGE | GET | /solutions/schools | apps/web/src/app/(marketing)/solutions/schools/page.tsx | (marketing) |
| PAGE | GET | /status | apps/web/src/app/status/page.tsx | — |
| PAGE | GET | /status/incidents | apps/web/src/app/status/incidents/page.tsx | — |
| PAGE | GET | /status/incidents/:slug | apps/web/src/app/status/incidents/[slug]/page.tsx | — |
| PAGE | GET | /studio | apps/web/src/app/(marketing)/studio/page.tsx | (marketing) |
| PAGE | GET | /studio/mobile-app | apps/web/src/app/(marketing)/studio/mobile-app/page.tsx | (marketing) |
| PAGE | GET | /studio/website | apps/web/src/app/(marketing)/studio/website/page.tsx | (marketing) |
| PAGE | GET | /support | apps/web/src/app/(portal)/support/page.tsx | (portal) |
| PAGE | GET | /support/tickets/:ticketId | apps/web/src/app/(portal)/support/tickets/[ticketId]/page.tsx | (portal) |
| PAGE | GET | /support/tickets/new | apps/web/src/app/(portal)/support/tickets/new/page.tsx | (portal) |
| PAGE | GET | /technology | apps/web/src/app/(marketing)/technology/page.tsx | (marketing) |
| PAGE | GET | /templates | apps/web/src/app/(marketing)/templates/page.tsx | (marketing) |
| PAGE | GET | /templates/:slug | apps/web/src/app/(marketing)/templates/[slug]/page.tsx | (marketing) |
| PAGE | GET | /terms | apps/web/src/app/(marketing)/terms/page.tsx | (marketing) |
| PAGE | GET | /tools | apps/web/src/app/(marketing)/tools/page.tsx | (marketing) |
| PAGE | GET | /tools/erp-selector | apps/web/src/app/(marketing)/tools/erp-selector/page.tsx | (marketing) |
| PAGE | GET | /tools/fee-calculator | apps/web/src/app/(marketing)/tools/fee-calculator/page.tsx | (marketing) |
| PAGE | GET | /tools/readiness | apps/web/src/app/(marketing)/tools/readiness/page.tsx | (marketing) |
| PAGE | GET | /tools/software-cost | apps/web/src/app/(marketing)/tools/software-cost/page.tsx | (marketing) |
| PAGE | GET | /tools/website-audit | apps/web/src/app/(marketing)/tools/website-audit/page.tsx | (marketing) |
| PAGE | GET | /tour | apps/web/src/app/(marketing)/tour/page.tsx | (marketing) |
| PAGE | GET | /verify/certificate | apps/web/src/app/(public)/verify/certificate/page.tsx | (public) |
| PAGE | GET | /verify/id-card | apps/web/src/app/(public)/verify/id-card/page.tsx | (public) |
| PAGE | GET | /website | apps/web/src/app/(portal)/website/page.tsx | (portal) |
| PAGE | GET | /website/analytics | apps/web/src/app/(portal)/website/analytics/page.tsx | (portal) |
| PAGE | GET | /website/appearance | apps/web/src/app/(portal)/website/appearance/page.tsx | (portal) |
| PAGE | GET | /website/builder | apps/web/src/app/(portal)/website/builder/page.tsx | (portal) |
| PAGE | GET | /website/builder/:pageId | apps/web/src/app/(portal)/website/builder/[pageId]/page.tsx | (portal) |
| PAGE | GET | /website/cms/*section? | apps/web/src/app/(portal)/website/cms/[[...section]]/page.tsx | (portal) |
| PAGE | GET | /website/domains | apps/web/src/app/(portal)/website/domains/page.tsx | (portal) |
| PAGE | GET | /website/media | apps/web/src/app/(portal)/website/media/page.tsx | (portal) |
| PAGE | GET | /website/navigation | apps/web/src/app/(portal)/website/navigation/page.tsx | (portal) |
| PAGE | GET | /website/pages | apps/web/src/app/(portal)/website/pages/page.tsx | (portal) |
| PAGE | GET | /website/preview | apps/web/src/app/(portal)/website/preview/page.tsx | (portal) |
| PAGE | GET | /website/publishing | apps/web/src/app/(portal)/website/publishing/page.tsx | (portal) |
| PAGE | GET | /website/seo/*slug? | apps/web/src/app/(portal)/website/seo/[[...slug]]/page.tsx | (portal) |
| PAGE | GET | /website/setup | apps/web/src/app/(portal)/website/setup/page.tsx | (portal) |
| PAGE | GET | /website/templates | apps/web/src/app/(portal)/website/templates/page.tsx | (portal) |
| PAGE | GET | /website/versions/*slug? | apps/web/src/app/(portal)/website/versions/[[...slug]]/page.tsx | (portal) |

Machine-readable copy: ROUTE_INVENTORY.json.
