# Arclivo visitor support

## Delivery plan

| Phase | Scope | Acceptance check |
| --- | --- | --- |
| 1. Visitor guide and developer preview | Public marketing widget, English, Hindi and Hinglish, reviewed FAQ replies, support links and optional local Gemini testing | Public questions stay in the browser. Missing keys, provider timeouts and quota errors leave the FAQ usable. |
| 2. Knowledge and provider readiness | Assign owners for public sources, review answers, track revisions and evaluate language quality. Check audience eligibility and data handling before enabling any external model. | Test representative questions against approved sources. Keep public responses local wherever external processing is unsuitable. |
| 3. Ticket handoff | Offer a consent-based contact form, route sales, billing and technical requests, and return a ticket reference. | Verify guest ticket ownership, deduplication and isolation from school tickets. |
| 4. Support operations | Add assignment, human replies, CRM handoff, notifications and access controls. | Check operator permissions and delivery with test contacts. |
| 5. Launch checks | Set usage budgets, spam protections, retention rules, reporting and rollback controls. | Exercise quota exhaustion, privacy checks, mobile access and provider rollback before rollout. |

## Phase 1

Open a marketing page such as `/faq` and choose **Product Guide**. The widget chooses a reply language from the question unless the visitor selects a language. The widget keeps the last 30 turns in memory. Clearing the conversation or reloading the page removes them. Support links lead to existing destinations. This phase does not create tickets.

## Phase 2

The public guide now has 13 product FAQs and 21 answers based on Help Center workflows, each in English, Hindi and Hinglish. It matches the words in a question to reviewed phrases, gives specific workflows priority, and offers choices for equally strong matches. It uses only the immediately preceding topic for short follow-ups. Unmatched questions can return relevant links from the public search index, including published documentation, followed by FAQ and support links.

Try asking “Fees kaise manage hoti hai?” and choosing “Fees ki receipt”. The answer explains the payment requirement and links to the receipt guide. Try “invoice or receipt” for a choice of topics. Clear the chat to reset follow-up context.

### Review and revision process

- The local preview lists each answer, translation, owner role, revision and source. These owner roles identify who should review content. They do not assign staff accounts or route tickets.
- Sales owns plans and demos. Website owns domains and publishing. Finance owns fees, billing and payroll. Academics owns classroom and exam workflows. Support owns account access and general operational help. Product owns platform overviews, security, mobile availability and onboarding.
- Maintain product FAQs in `apps/web/src/features/marketing/product-assistant/support-topics.ts`. Check linked public pages, preserve availability qualifications and increment the answer revision when wording changes.
- Maintain workflow answers in `guide-articles.ts` beside the FAQs. Check all three translations against the steps, prerequisites and troubleshooting in the bundled Help Center catalog. Update the revision and pin the article's current `lastReviewed` value in `sourceReview`. Record source changes by updating the catalog date. Git records the wording history.
- The runtime excludes workflow answers with missing, preview-only or differently dated catalog entries. The local preview flags them and the knowledge tests fail until they are reconciled. Dates refer to the bundled catalog. CMS overrides at the same URL require a separate content check.
- Run the checks below before publishing. Keep the sample questions independent of the matching phrases so that tests exercise common wording, spelling errors, mixed languages, ambiguous requests and unsupported questions.

### Provider decision

Public support remains local. The support pages serve students as well as adults. [Gemini API terms](https://ai.google.dev/gemini-api/terms) restrict use on sites likely to be accessed by people under 18 and prohibit personal, sensitive or confidential information on unpaid services. Enabling billing alone cannot resolve the audience restriction. The local adult developer preview accepts an allowlisted topic and language and can display a model rewrite alongside the reviewed answer. It has no access to live school records. Reassess audience, region, retention and data processing before any provider rollout.

## Phase 3

On a public marketing page, open **Product Guide → Create a ticket**. The latest question suggests a department locally. The visitor can change it. The message starts blank. The basic form sends the team, reply email, message, language and explicit consent. Sales and Partnerships can also include the optional details described below. The chat transcript stays in the browser. The developer preview cannot submit real tickets.

| Request | Queue |
| --- | --- |
| Pricing, quote, demo, onboarding | Sales |
| Payment, invoice, refund, subscription usage | Billing |
| Sign-in, apps, service errors | Technical support |
| Domains, site builder, publishing | Website |
| Reseller or partner enquiry | Partnerships |
| Other requests | General support |

The API at `/api/v1/public/visitor-tickets` accepts same-origin marketing requests. The database records consent version and time, a random reference and status. Identical retries from the same form reuse a receipt, including simultaneous submissions. A new form starts a new request. A successful submission replaces the browser's latest receipt cookie. **Latest ticket** uses that HTTP-only cookie to show the reference, team and status for up to 24 hours. Clearing chat resets the local conversation. It does not delete submitted tickets. The cookie shows browser possession only. Email ownership is unverified and a reference alone provides no access.

Staff with `platform.support.view` can open `/admin/support/inbox?channel=visitor` to search tickets and filter by team. Each queue lists up to 100 recent matches. Open a ticket to manage the conversation. Visitor support grants no access to a school's data. School members should continue using authenticated portal support for private issues.

### Storage and testing

- Deploy migration `20270521000000_visitor_support_tickets` before serving the new route. It creates a separate table with row-level policies. No school or partner ticket records are modified.
- Phase 5 adds shared budgets and automated maintenance.

## Phase 4

Apply `20270522000000_visitor_support_operations` after the visitor ticket migration. Open **Admin → Support → Website visitors** at `/admin/support/visitors`. Search by reference, email or message and filter by department and queue. Counts cover all departments. The newest 100 matching tickets appear first.

- The active platform role registry currently gives support access to Super Admin. Existing two-factor checks apply. Assignment requires `platform.support.assign`. The list includes active support-capable platform members with current view and reply grants. No new role or account is granted access by the migration.
- Use **Send reply** with `platform.support.reply`. An unassigned ticket goes to its first responder. Only the assignee or an operator with assignment rights can reply to or resolve an assigned ticket. Use `platform.support.resolve` to mark progress, resolve, close a resolved ticket or reopen it. Changes are audited without message text. Refresh on a revision conflict.
- **Email a notice** is optional and uses the existing Resend settings. It contains instructions only. The ticket and reply stay on the site. Provider acceptance does not guarantee inbox delivery. Delivery failures leave the reply visible. Disabled delivery records a failed notice. An interrupted send can remain pending. Check the provider before sending another notice.
- In **Product Guide → Create a ticket → Latest ticket**, use **Refresh replies** in the original browser. A support reply allows one visitor response and returns the ticket to the active queue. The latest receipt expires 24 hours after submission. A newer submission replaces it. In-app replies stop at expiry. Never request student records, credentials or payment details.
- Sales and Partnerships visitors may opt in separately to CRM storage and follow-up. They supply their name, phone, role, school, city and state. **Create CRM lead** requires both `platform.sales.leads.manage` and `platform.sales.leads.assign`. The transaction saves the lead, consent and activity without a transcript or promotional opt-in. An existing active contact or matching school and city blocks automatic creation. Review duplicates in Sales.

### Phase 4 verification

Run `pnpm exec vitest run --maxWorkers=1 apps/web/src/features/marketing/product-assistant apps/web/src/features/marketing/tests/visitor- apps/web/src/server/marketing/visitor-tickets.test.ts`. For the database test, make a disposable schema-only clone including all three visitor migrations and grants at `127.0.0.1/visitor_support_phase3_qa`. Load [synthetic test accounts](./visitor-qa.sql) once as its database administrator. Set `VISITOR_TICKET_QA_URL` to its application runtime connection. The test exercises platform authorization with a synthetic actor, row-level policies, concurrent writes, replies, status changes, mocked email and duplicate prevention. It leaves test records in the disposable database.

## Phase 5

### Deployment and rollback

Apply `20270523000000_visitor_launch_controls` after the two ticket migrations. Deploy the worker and web application with matching schemas. Keep direct web ports private. Use HTTPS through the supplied Nginx proxy or a proxy that overwrites `X-Real-IP` from a trusted source. Production requires a shared `AUTH_SECRET` on every web replica.

| `VISITOR_SUPPORT_MODE` | Behaviour |
| --- | --- |
| `active` (default) | Normal operation within the configured budgets |
| `paused` | Reject new submissions and preview requests. Existing receipts and follow-ups remain available. |
| `faq` or invalid | Keep local answers and authorized staff access to existing records. Block public ticket APIs, staff replies, developer previews and new CRM handoffs. |

To roll back a provider, set its daily limit to zero on all replicas and restart. Already dispatched requests may finish. To change widget controls, also rebuild or revalidate cached marketing pages. A cached page cannot override the server checks. Restore the previous settings to resume service.

| Setting | Default | What is counted |
| --- | --- | --- |
| `VISITOR_TICKET_DAILY_LIMIT` | 200 | New committed tickets. Identical retries reuse the receipt. |
| `VISITOR_EMAIL_DAILY_LIMIT` | 0 | Optional notice attempts. In-app replies remain available if email is suppressed. |
| `VISITOR_GEMINI_DAILY_LIMIT` | 20 locally, 0 in deployment examples | Local preview requests, including unsuccessful provider attempts. |
| `VISITOR_PURGE_CLOSED` | false in worker | Enable only after approval of the 90-day retention period. |

Budgets reset at 00:00 UTC (05:30 IST). Use whole numbers from 0 to 100,000. Zero and invalid limits block that channel. The shared limits count requests and cannot guarantee a provider's billing tier. The preview falls back to the reviewed answer if a reservation fails.

Each address gets six submissions, six replies and twenty receipt checks per minute. A local prefilter covers malformed traffic. PostgreSQL enforces shared limits on well-formed requests. Each email address is limited to three new tickets and three notification attempts per UTC hour. The usage table uses HMAC fingerprints and contains no raw address, question or transcript. Intake rejects a filled bot-trap field and unexpected properties.

### Reporting and retention

Expand **Last 7 days** in **Admin → Support → Website visitors** to review received tickets, answered tickets, resolved or closed requests and leads for that cohort. The dashboard also shows daily usage, expired active receipts, unsuccessful notices and records eligible for cleanup across departments.

The hourly `support.visitor-maintenance` job removes expired counters. When explicitly enabled, it also removes up to 500 closed tickets per run whose last change was more than 90 days ago. Replies are removed with their tickets. Open, reopened and resolved tickets remain. CRM records, audit logs and backups have separate lifecycles. Disabling cleanup stops future deletion. Restoring deleted tickets requires a retained backup.

### Release checks

- Run the Phase 4 integration suite and preview tests. Run [the retention check](./visitor-retention-qa.sql) as administrator on the disposable QA database. It rolls back its fixtures and checks expiry, repeated cleanup and age and status boundaries.
- On an isolated instance, set the ticket budget to one above current usage. Submit a ticket, reply and refresh on a phone-sized screen. Verify the next new request returns HTTP 429 with a retry interval, preserves the draft and leaves the receipt usable. A separate browser should receive 404 even with the reference.
- Verify both rollback modes and zero provider caps without contacting external services. Confirm the worker schedule and TLS proxy on the target deployment before go-live. Review the eligible count before enabling deletion.

## Optional Gemini test for adult developers

1. Use an unbilled project with free quota for [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing). Check [active limits](https://aistudio.google.com/rate-limit) and [terms](https://ai.google.dev/gemini-api/terms) before use. A key from a billed project can incur charges.
2. Put `ARCLIVO_ASSISTANT_GEMINI_KEY` in the repository root’s ignored `.env`. Keep it out of client variables, source control and chat.
3. From the repository root run `pnpm --filter @arclivo/web dev --hostname 127.0.0.1 --port 3124` and visit [the local preview](http://127.0.0.1:3124/dev/product-assistant). Keep the dev server on loopback.
4. Choose a suggested question. **Gemini preview** identifies a generated response. **Gemini unavailable · FAQ** identifies a local fallback. Remove the key and restart to disable external requests.

The preview sends a topic ID and language to the local server. Only reviewed FAQ copy and formatting instructions go to Gemini. Unmatched questions and blocked prompts stay local. The server limits previews to five attempts per minute per process and enforces a shared daily cap through PostgreSQL. This requires a migrated database and cannot verify the provider's billing tier. The public widget stays local even when the key is present.

## Verification

Run `pnpm exec vitest run apps/web/src/features/marketing/product-assistant apps/web/src/server/marketing/assistant-preview.test.ts` from the repository root. These tests mock the provider and require no credentials.
