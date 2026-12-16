# Platform role feature inventory

The route inventory contains 83 page files under the platform app route group. See PAGE_TEST_MATRIX.md for each route and its evidence status. The repository also contains 700 API route files across all application areas. That count includes non-platform school, portal, website, and webhook APIs.

## Super Admin

Role key SUPER_ADMIN. The local role assignment showed 96 enabled permissions. Source features span school and branch oversight, platform roles, subscriptions and billing, platform websites and templates, support and operations, analytics, mobile applications, and sales and marketing. The audit did not execute privileged mutations or verify every route and form.

## Platform Admin

Role key PLATFORM_ADMIN. The local role assignment showed 9 enabled permissions. The role registry includes school, branch, domain, subscription, plan, system-health, support-management, and mobile read access. Employee, system-health, and support permissions shown as planned remain inactive. Local admin page loads in the prior smoke pass do not count as complete Platform Admin workflow testing.

## Billing Manager

Role key BILLING_MANAGER. The local role assignment showed 8 enabled permissions. The billing navigation contains billing overview, plans, subscriptions, invoices, payments, and refunds. The supplied screenshot showed the subscription-plan page and its empty-state message. A separate local database inventory reported three fictional draft plans, and that mismatch was not reconciled during this audit. No invoices, payment records, refunds, or subscription mutations were made.

## Sales Executive

Role key SALES_EXECUTIVE. The local role assignment showed 6 enabled permissions. The main implemented feature area is the school sales CRM, lead management, demo booking, and pipeline analytics. Local service reads passed with an empty fictional lead set. Lead creation, assignment, follow-up, demo booking, and onboarding workflows remain untested.

## Support Executive

Role key SUPPORT_EXECUTIVE. The local role assignment showed 1 enabled permission, platform.support.grant_access. Ticket view, update, and close permissions are planned and remain inactive in the role template. The support inbox, knowledge base, incidents, attachments, ticket lifecycle, and access-grant workflow were not exercised.

## Website Designer

Role key WEBSITE_DESIGNER. The local role assignment showed 13 enabled permissions. The route inventory covers websites, components, templates, page editing, preview, SEO, releases, publication, analytics, and redirects. The demo identity has no active website assignment, so its list must remain empty. After the authorization fix, the platform website API and page both returned an empty assigned scope. Content editing, preview tokens, review, publishing, and rollback were not exercised.

## Common controls

The implementation includes platform authentication with second-factor verification, role-aware navigation, profile controls, search, filters, pagination, dashboard summaries, and role-specific actions. Only local demo sign-in identity and selected page or service reads were observed. Remaining common controls are tracked in BUTTON_TEST_MATRIX.md.
