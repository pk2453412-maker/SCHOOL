# Platform page test matrix

There are 83 page files under apps/web/src/app/(platform). Only evidence explicitly recorded for this local audit is marked below. Other routes remain untested.

| Route | Evidence status | Notes |
|---|---|---|
| /admin | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/analytics | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/analytics/infrastructure | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/analytics/revenue | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/analytics/school-usage | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/analytics/subscriptions | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/automation | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/automation/monitoring | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/automation/workers | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/billing | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/billing/invoices | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/billing/payments | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/billing/plans | PARTIAL | The supplied screenshot showed the subscription plan page and empty-state messaging. The current demo plan listing was not reconciled in this audit. No plan workflow was submitted. |
| /admin/billing/refunds | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/branches | FIX_APPLIED_UI_RETEST_PENDING | The supplied screenshot showed a temporary-unavailable state. Directory SQL text casts were applied. Post-migration UI and control testing remain pending. |
| /admin/communication | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/domains | FIX_APPLIED_UI_RETEST_PENDING | The supplied screenshot showed a temporary-unavailable state. Directory SQL text casts were applied. Post-migration UI and control testing remain pending. |
| /admin/domains/[domainId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/marketing/content | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile | FIX_APPLIED_UI_RETEST_PENDING | The supplied screenshot showed a temporary-unavailable state. Sequential service lookup was changed. Post-change page retest remains pending. |
| /admin/mobile-apps | PARTIAL | The supplied screenshot showed the application dashboard and empty fixture state. Creation CTA and page route were permission-gated in source. Positive and negative role UI tests remain pending. |
| /admin/mobile-apps/[schoolAppId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/analytics | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/android | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/branding | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/builds | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/distribution | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/download-links | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/features | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/iphone | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/preview | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/release-history | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/settings | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/[schoolAppId]/updates | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/analytics | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/build-logs | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/build-queue | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/bulk-updates | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/distribution-settings | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/new | PARTIAL | Server-side create permission guard added. No create flow was submitted. |
| /admin/mobile-apps/releases | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/releases/[releaseId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/releases/new | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/mobile-apps/settings | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/operations | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/readiness | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/sales | API_PASS_UI_RETEST_PENDING | Sales lead list and pipeline analytics service reads pass with empty demo data. The page itself has not been browser-retested after the database grant fix. |
| /admin/sales/leads/[id] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/schools | SMOKE_ONLY | Opened during an earlier local admin smoke pass. No school mutation or post-fix retest was recorded. |
| /admin/schools/[schoolId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/subscriptions | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/support/incidents | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/support/knowledge-base | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/support/my-workspace | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/support/tickets | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/system | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites | PASS_AFTER_FIX | Website Designer session showed the empty assigned-sites state. The API returned total 0. No content mutation was performed. |
| /admin/websites/[websiteId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/analytics | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/approvals | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/builder | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/builder/[pageId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/cms | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/configuration | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/content | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/media | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/pages | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/preview | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/publishing | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/seo | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/versions | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/[websiteId]/versions/[releaseId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/components | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/components/[componentKey] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/components/categories | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/publication-history | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/publication-queue | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/scheduled-publications | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/seo-issues | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/templates | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /admin/websites/templates/[templateId] | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
| /platform/roles | SMOKE_ONLY | Role template listing was opened in an earlier local admin pass. Assignments and privileged buttons were not exercised. |
| /platform/support-access | NOT_TESTED | Page file discovered in source inventory. No role-specific browser or API result was recorded. |
