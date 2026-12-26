# Phase 26 — Platform Admin Website Feature Inventory

**Project:** Arclivo School Cloud (`c:\Users\pk245\OneDrive\Desktop\f-school\SCHOOL`)  
**Phase:** 26 (Target: Platform Admin Website)  
**Expected Platform:** Website (`apps/web/src/app/(platform)/*`)  
**Other Platforms:** Android APK / iPhone PWA (`NOT APPLICABLE` for Platform Admin — Admin operates exclusively through responsive Web UI via `PlatformAppShell`; Sales Partner uses its separate PWA shell `/partner/*` and schools have school-branded apps managed *by* Platform Admin).

---

## 1. Surface & Route Totals Discovered

- **Platform Web Routes (`apps/web/src/app/(platform)/`):** `178` App Router files total (`167` under `/admin/*`, `/platform/roles`, `/platform/support-access`, plus layout/loading/error/docs), served behind `apps/web/src/app/(auth)/admin-login/page.tsx`.
- **Platform Backend API Routes (`apps/web/src/app/api/platform/` & `apps/web/src/app/api/v1/platform/`):** `226` API route handlers (`route.ts`).
- **Platform Navigation Sections (`apps/web/src/features/platform/platform-navigation.ts`):** `7` collapsible sidebar groups (`Overview`, `Schools`, `Sales & partners`, `Finance`, `Websites & school apps`, `Support & operations`, `System & settings`, `Settings` — `8` section objects including `Settings`) + `12` Quick Create actions (`quickCreate`), all resolving without 404s.

---

## 2. Implemented Platform Admin Feature Matrix

| Domain | Web Routes Discovered | Key Services & Backend Endpoints | Status & Notes |
| :--- | :--- | :--- | :--- |
| **Authentication & Session Security** | `/admin-login`, `/admin/profile`, `/admin/settings`, `/admin/settings/login-activity`, `/platform/roles` | `getVerifiedPlatformActor` (`schoolId === null`, `platformMembershipId !== null`), `(platform)/layout.tsx` (15-min 2FA window), `/api/v1/platform/account/sessions`, `/api/platform/roles`, `/api/platform/role-assignments/[assignmentId]/revoke` | Password + MFA (`TwoFactor`) + 15-min API/page window enforced |
| **Platform Dashboard & Action Center** | `/admin`, `/admin/activity`, `/admin/notifications` | `getCompanyDashboard`, `getCompanyActions`, `getCompanyActivity`, `listCompanyNotices`, `/api/v1/platform/company/{dashboard,search,activity,notifications}` | Period/date filters, MRR/collections charts, action center, CSV exports (`<= 5,000` rows) |
| **School & Tenant Management** | `/admin/schools`, `/admin/schools/new`, `/admin/schools/overview`, `/admin/schools/onboarding`, `/admin/schools/review`, `/admin/schools/reports`, `/admin/schools/owners`, `/admin/schools/administrators`, `/admin/schools/[schoolId]/*`, `/admin/branches` | `getCompanySchoolCatalog`, `createPlatformSchool`, `getSchoolControlProfile`, `updateSchoolControlProfile`, `updateSchoolLifecycle`, `addCompanySchoolBranch`, `/api/platform/schools/*` | Lifecycle (`DRAFT`, `PENDING`, `TRIAL`, `ACTIVE`, `SUSPENDED`, `INACTIVE`, `ARCHIVED`) preserves historical records and blocks unsafe suspension during active trips/handovers |
| **Billing, Subscriptions & Company Finance** | `/admin/billing/*` (`plans`, `invoices`, `payments`, `payment-links`, `refunds`, `add-ons`, `coupons`, `credit-notes`, `reports`, `settings`, `workflows/[operation]`), `/admin/subscriptions`, `/admin/finance/*` | `platform-billing.service.ts`, `platform-billing-catalog.service.ts`, `company-finance.service.ts`, `/api/platform/billing/*`, `/api/platform/finance/*` | Strictly separated from school fee ledgers (`school_subscriptions`, `billing_invoices`, `billing_payments`, `billing_refunds`) |
| **Partner Commissions, Payouts & Disputes** | `/admin/commissions`, `/admin/commissions/disputes`, `/admin/withdrawals`, `/admin/payouts/batches` | `PartnerFinancialWorkspace.tsx`, `partner-financial.service.ts`, `/api/platform/finance/{withdrawals,payout-batches,disputes,bonuses,payment-methods}` | Separation of duties for payouts & ledger adjustments; SSR page guards repaired in Phase 26 (`P26-BUG-03`) |
| **Sales Partner Oversight & CRM** | `/admin/sales`, `/admin/sales/{leads,prospects,follow-ups,demos,onboarding,analytics}`, `/admin/sales/partners/{page,applications,support,targets}` | `sales-crm.service.ts`, `sales-partner-admin.service.ts`, `sales-partner-application.service.ts`, `/api/v1/platform/sales/*` | Partner attribution and role checks decoupled from partner application approval |
| **Release, QR & White-Label App Management** | `/admin/mobile`, `/admin/mobile-apps/*` (`new`, `analytics`, `build-queue`, `build-logs`, `bulk-updates`, `distribution-settings`, `posters`, `releases`, `releases/new`, `releases/[releaseId]`, `[schoolAppId]/*`) | `mobile-apps.service.ts`, `mobile-admin.service.ts`, `/api/v1/platform/mobile`, `/api/v1/platform/mobile-apps/**`, `/api/v1/platform/system/releases` | Release lifecycle (`VALIDATING -> PENDING_APPROVAL -> APPROVED -> SCHEDULED -> PUBLISHED / WITHDRAWN`), verified HTTPS QR/A4 PDF posters |
| **Website Builder, Domains & Marketing CMS** | `/admin/websites/*`, `/admin/domains`, `/admin/domains/[domainId]`, `/admin/branding`, `/admin/marketing/content` | `publication.service.ts`, `platform-domain.service.ts`, `marketing-cms.service.ts`, `/api/v1/platform/{websites,domains,marketing}/*` | Publication queues, DNS/certificate health, legal/editorial CMS versioning |
| **Support, Incidents, Maintenance & Automation** | `/admin/support/*`, `/admin/feedback`, `/admin/announcements`, `/admin/communication`, `/admin/maintenance`, `/admin/operations`, `/admin/automation/*`, `/admin/qa/*`, `/admin/readiness`, `/admin/system`, `/admin/system/[section]`, `/platform/support-access` | `platform-support.service.ts`, `workflow-runtime.service.ts`, `inbox-announcements.service.ts`, `system-control.service.ts`, `support-access.service.ts` | Support tickets/SLAs, scoped 2-hour JIT support access, fail-closed comms overview (`P26-BUG-01`) |
