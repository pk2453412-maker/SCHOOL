# 06. Forms, Validation & CRM Lead Integration Verification

- **Summary Status**: Client Validation & Error Recovery **PASS** | Live Database Submission Round-Trip **BLOCKED** (Docker QA PostgreSQL container offline on port `55433`)

## Public Forms Tested in Chromium (`/book-demo`, `/contact`, `/request-callback`, `/request-quote`)

| Flow | Scenario Checked | Observed Behavior | Status |
|---|---|---|---|
| Book a Demo (`/book-demo`) | Empty form submit | Renders `main [role="alert"]` inline privacy/validation message; blocks network submission | **PASS** |
| Book a Demo (`/book-demo`) | Invalid email (`not-an-email`) + short phone (`123`) + leading spaces | Displays `main [role="alert"]` error cleanly; preserves `School or Institution Name` input | **PASS** |
| Book a Demo (`/book-demo`) | Simulated backend maintenance (`HTTP 503` via Playwright route intercept) | Displays recoverable server error banner; preserves entered form inputs (`inputPreservedAfter503: true`); zero fake confirmation | **PASS** |
| Contact Us (`/contact`) | Empty submit + Existing Customer Support toggle | Displays inline alert on invalid submit; Support toggle routes cleanly to `/login` (`Sign In to Support Portal`) | **PASS** |
| Request a Callback (`/request-callback`) | Empty submit | Displays inline validation banner; does not promise unapproved callback SLAs | **PASS** |
| Request a Quotation (`/request-quote`) | Query prefill `?students=1200&branches=3&plan=CAMPUS` | Renders `01. School Details` with `Continue` button (`quoteLoadedStep1: true`) and carries parameters cleanly | **PASS** |

## Backend & CRM Boundary Notes
- Code inspection confirmed `POST /api/v1/public/demo-requests` (`apps/web/src/app/api/v1/public/demo-requests/route.ts`) and `POST /api/v1/public/contact-inquiries` (`apps/web/src/app/api/v1/public/contact-inquiries/route.ts`) apply IP-based public rate limits (`8/60s` and `10/60s`), `idempotency-key` header propagation, partner referral resolution (`public.resolve_sales_partner_referral`), and duplicate advisory-lock guards inside `apps/web/src/server/marketing/sales-crm.service.ts`.
- Live end-to-end DB insertion against an isolated `arclivo_qa` database could not be run without mutating the local dev DB because Docker Desktop and QA PostgreSQL port `55433` were offline in this workspace session.
- **Pricing Catalog Consistency**: `getPublicPublishedPlans()` returns `approvedCatalogAvailable: false` when zero active published plans exist; `/pricing` and `/pricing-calculator` accurately display consultation-only UI without invented prices or discounts.
