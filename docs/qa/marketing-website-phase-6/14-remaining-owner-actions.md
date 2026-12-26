# 14. Remaining Owner Actions & Non-Blocking Items

These items depend on owner business approvals, external runtime services, or out-of-scope modules rather than marketing frontend code defects:

1. **Isolated PostgreSQL E2E Lead Submission Run**: Docker Desktop (`arclivo_qa` on port `55433`) was stopped during this workspace session. Start QA Postgres/Redis and run `pnpm qa:browser-check` or Playwright form tests against `arclivo_qa` to confirm live DB insertion and Admin CRM dashboard lead visibility.
2. **Publish Approved Commercial Tariffs (Optional)**: `getPublicPublishedPlans()` finds zero active public plans by default; `/pricing` and `/pricing-calculator` run accurately in transparent quotation mode. Publish approved `SubscriptionPlan` + `PlanVersion` rows when ready to display live recurring rates.
3. **Approve Draft Legal Policy Effective Dates & Details**: Review and replace `"Pending Authorized Legal / Commercial Sign-Off"` banners in `apps/web/src/features/marketing/legal/legal-documents-data.ts` (`/privacy`, `/terms`, `/refund-policy`, `/cancellation-policy`, `/cookie-policy`, `/acceptable-use`, `/data-protection`) once counsel signs off.
4. **Confirm Official Direct Support Phone / Address / Social Links (Optional)**: Public routing directs schools online to `/contact`, `/request-callback`, `/book-demo`, `/request-quote`, and `/customer-support`; no unverified telephone hotline, WhatsApp number, or physical street address is fabricated.
5. **Lighthouse CLI Audit Against Deployed HTTPS Environment**: Run official Google Lighthouse mobile + desktop audits once deployed to production staging with HTTPS and Brotli/Gzip CDN enabled (local workspace lacks the `lighthouse` package).
6. **Out-of-Scope Root 404 & Template Preview Heading Hierarchy (`KNOWN-09`, `KNOWN-10`)**:
   - Decision whether root `apps/web/src/app` should define a branded marketing-aware root `not-found.tsx` across unknown top-level paths without impacting school sites.
   - Decision whether `@arclivo/website-builder` `<WebsiteRenderer>` should accept a `previewMode` heading-level prop (`h2` instead of `h1`) so embedded website studio frames do not emit a second `<h1>`.
