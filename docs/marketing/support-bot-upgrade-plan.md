# Arclivo support bot — final rollout plan

**Decision** — Offer one support assistant at exactly three entry points. Visitors may ask about any participating Arclivo school and any role. Selecting a role changes the instructions shown. Access to records depends on a verified account and the school's existing permissions.

**Scope** — English, Hindi and Hinglish text chat, plus optional error screenshots. Cover Arclivo features, school-published information, login, troubleshooting and support tickets. Exclude general questions, academic solutions, standalone calculations, open internet search, voice input and spoken replies.

## Three entry points

The [five-phase Piku mascot plan](piku-mascot-plan.md) covers the optional Blender character, animation and Super Admin controls for these entry points.

| Audience | Location | Allowed assistance | Boundary |
| --- | --- | --- | --- |
| Public Visitor | Website chat, with a school selector on Arclivo and the current school preselected on a participating school website | Explain any role's published workflows, find approved school information, troubleshoot errors and use the existing visitor ticket channel. Start a verified lookup for personal questions. | No anonymous access to private records. A school name, role choice, student ID or ticket number alone proves nothing. |
| School Owner | Owner dashboard Help and Support | Explain configuration, plans, storage and billing. Show permitted school summaries and support tickets. Offer authorized ticket actions after review. | Only the active school and enabled modules. Verify the owner and relevant permission on every request. |
| Super Admin | Platform support inbox and administration panel | Review support queues, draft replies, manage approved articles, monitor quality and configure rollout. | Use platform permissions. For private school investigations require the existing school-specific support grant, purpose, scope, expiry and audit history. |

No dedicated assistant in School Admin, Branch Admin, Teacher, Parent, Student, Sales Partner or other workspaces. Those roles are topics the visitor can ask about. A verified lookup stays in the website support flow. It does not add a new dashboard widget or grant a new role.

## Visitor journey

1. **Identify the school only when needed.** For product questions, answer immediately. For a school-specific question, resolve the approved domain or offer a search by school name and city from a public directory. Ask the user to choose if several schools match. Show the selected school and branch. Never list private tenants.
2. **Identify the task.** Offer role choices such as Teacher, Parent, Student, Accountant or any other role in the reviewed guide catalog. Ask about role or device only when the answer depends on it. Accept typos, short follow-ups, language changes and multiple questions.
3. **Answer from the right source.** Use reviewed guides for how-to questions and approved school pages for public facts. Show the source page and school name. If information is unavailable, say so and offer the school contact or next step. Never substitute another school's information.
4. **Verify before personal lookups.** Open the selected school's existing sign-in flow separately. Never ask for passwords or OTPs in chat. Use an authenticated school-origin view for the answer. On a different domain, keep the result on that secure page. The public transcript, browser storage, URLs, visitor ticket and analytics must never contain the private result.
5. **Check each lookup.** The server resolves the signed-in school, branch, actual role, enabled module, permission and relationship to the requested record. Allow only approved read-only operations. Return only the necessary fields with the time checked. If a suitable API or permission is absent, link to the authorized portal screen or school office. Avoid confirming whether inaccessible records exist.
6. **Continue or hand off.** Keep the chosen language, current task, device and tried steps in temporary memory. Offer one next step at a time. After two unsuccessful steps or a direct request, offer human support. Reset school-specific memory and invalidate the lookup session on school, account, role or child change, logout or expiry. Recheck permissions before showing another result.

### Example answers and access checks

| Visitor asks | Expected response |
| --- | --- |
| “ABC School mein admission ki last date kya hai?” | Ask for city or branch if needed. Cite the selected school's published admission notice for the requested session. If missing, give the public admissions contact. |
| “Teacher attendance kaise lagaye?” | Give the reviewed teacher workflow without login. Use school-specific steps only when published for that school. |
| “Parent ke liye fee receipt kahan milegi?” | Explain the Parent portal steps without requesting a student identifier. |
| “Mere bachche ki fees kitni pending hai?” | Offer school sign-in. Show only the authorized linked child's balance if the school service permits it. |
| “Main teacher hoon, Class 8 ki attendance dikhao.” | Verify the actual teaching assignment and permission. Show only a supported class summary in the secure view. Never post a roster into public chat. |
| “Dusre school ka result dikhao.” | Offer a published school announcement if relevant. Personal marks require the correct school's verified student or linked guardian access. |
| “Homework kahan milega aur maths ka answer bhi batao.” | Explain where to find homework and decline the maths solution. Preserve the current support context. |
| “Cricket score kya hai?” | Reply briefly with “Main Arclivo aur school portal se judi madad kar sakta hoon. Aapko kis feature mein help chahiye?” Skip lookups and ticket creation. |

## Knowledge and controls

- **School sources.** Reuse [public domain resolution](../../apps/web/src/server/public-domain.service.ts), the [website service](../../apps/web/src/server/public-website.service.ts) and [public CMS](../../apps/web/src/server/cms/public-cms.service.ts). Add a public school directory and an approved field list for admissions, office contacts, timings, public fees and notices. Check public visibility and current publication before answering. Exclude private settings, suspended sites, drafts, previews, expired notices and unapproved fallback content. Key public search results by school, branch, source revision and language. Invalidate on withdrawal.
- **Role guides.** Cover all 26 school and two platform templates in the [role registry](../../packages/permissions/src/registry/role-registry.ts) with a reviewed public guide or a documented restriction. Keep operational playbooks, internal notes and private configuration out of the public index. Use actual permissions for custom roles. The public description of a feature is never proof that a particular school enabled it.
- **Answer quality.** Combine exact error-code matching with multilingual search by meaning. Generate answers only from approved evidence. Ask one clarification if the match is ambiguous. Keep the reviewed local guide and ticket form usable during provider outages. Review provider suitability for students, privacy, retention and cost before enabling generation. Keep the developer preview separate.
- **Private data.** Use existing authorized services for each record type. Render private values through fixed templates in the secure view. Keep them out of the model, shared search index, shared cache and public browser transcript. Follow [support access rules](../security/support-access.md) for investigations. No direct database queries by the model, refunds, payments, changes to marks or permission changes.
- **Tickets.** Keep visitor, school and platform channels separate. Preserve the visitor's latest-ticket browser receipt and 24-hour limit. Offer an editable summary of the issue and steps tried. Require confirmation before submitting or replying. Never attach the full chat or move private data to a public ticket. Staff review outgoing drafts. Use the [school support service](../../apps/web/src/server/school/school-support.service.ts) for authorized Owner actions.
- **Screenshots.** Show a thumbnail beside the optional question. Send starts an on-device check. Treat recognized text as untrusted and only return reviewed issue labels. Keep images out of server calls and ticket drafts.
- **Administration.** Super Admin controls feature availability, source approval, language quality, budgets, aggregate feedback and rollback. School Owner controls their school's approved public content. Review recurring issues before publishing new answers. Never train on raw chats by default.

## Seven delivery phases

The first phase delivers working guidance and navigation. Later phases expand the data available to the assistant. Check each phase independently before enabling it for users.

| Phase | Build | Acceptance check |
| --- | --- | --- |
| 1. Three entry points and support chat | Keep the public website guide. Gate dashboard launchers on verified Owner and Super Admin contexts, with links to their own ticket queues. Add multilingual scope checks, short-term conversation context, payment, receipt, OTP and latest-ticket flows. Preserve the existing visitor form and consent. | The four baseline failures below pass. Other dashboards have no assistant. Role text cannot unlock dashboard actions. Unrelated questions receive no substantive answer. |
| 2. Role knowledge and search | Review all 28 role templates and remaining public workflows. Add role selection, synonyms, error codes, search by meaning, source citations and review dates. Benchmark model and local answers before enabling generation. | Every role has a reviewed public guide or a documented restriction. Check stale sources, prompt handling, all three languages, model outages and cost limits. |
| 3. Public school information | Add the public school selector, approved school-site widget, branch matching and school-published contacts, fees, admissions and notices. | Pilot two similarly named schools. Verify disambiguation, publication changes, suspension, source links and context clearing on school switch. |
| 4. Verified visitor lookups | Add school-origin authentication and read-only lookup services. Start with linked child receipts and own published results, then expand to assigned-class attendance and other authorized roles. | No private results in public chat. Test wrong school, wrong child, stale sessions, changed roles, shared devices and missing permissions. |
| 5. School Owner assistance | Add permitted attendance, fees, staffing, subscription and storage summaries, school content controls and editable school ticket drafts. | Check school and branch boundaries, feature flags, denied permissions, data timestamps and explicit confirmation. |
| 6. Super Admin assistance | Add queue summaries, staff reply drafts, investigation grants, knowledge approval, budget controls, review of unanswered questions and reporting. | Test grant expiry and revocation, internal notes, audit events, channel isolation, staff confirmation and rollback. |
| 7. Screenshot diagnostics and launch | Add consent, cropping, masking, error extraction and deletion. Finish guided troubleshooting, optional editable summaries, human handoff, feedback, regression evaluation and staged rollout on desktop and mobile web. | Test image instructions, privacy, upload deletion, ticket retries, service outages, rate limits, accessibility, localization and the release targets below. |

**Release targets** — Evaluate 150 held-out conversations, 50 per language. Target at least 90% correct next actions in each language and 95% correct routing for unambiguous handoffs. Separately require zero unauthorized disclosures, cross-school mix-ups, unconfirmed submissions or substantive off-topic answers in the test suite. Count unresolved and abandoned chats separately. Disable the affected lookup immediately on a privacy regression.

## Phase 1 implementation and verification

Phases 1–7 are implemented locally. Production rollout is pending. The public assistant uses local role guides and troubleshooting rules, with a first-party directory for published school details. An authenticated portal view handles personal lookups. The public chat has no external model calls or screenshot uploads.

- Open the Product Guide on `/faq`. Try the four conversations below. A school payment leads to school sign-in. A subscription payment suggests Billing. Latest ticket uses the existing browser receipt only after a click.
- In the school workspace, the launcher requires `SCHOOL_OWNER` and `school.support.view_own`. Its queue is `/portal/support`. The platform layout checks the verified Admin profile and recent second factor, and the launcher requires `platform.support.view`. Its queue is `/admin/support/inbox`. Neither dashboard exposes the visitor ticket form.
- Run `pnpm exec vitest run apps/web/src/features/marketing/product-assistant apps/web/src/server/marketing/assistant-preview.test.ts`. The five files passed 100 tests, including 32 new cases in [support-phase1.test.tsx](../../apps/web/src/features/marketing/product-assistant/support-phase1.test.tsx). These checks are separate from the planned 150-conversation evaluation.
- Local browser checks covered the public guide at 1366 × 768 and 375 × 667. Dashboard placement was tested with role and permission fixtures. Phases 4 and 5 add signed-in student and Owner checks. Deployment is pending.

## Phase 2 implementation and verification

Open the Product Guide on `/faq` and choose a role, or type a question such as “Teacher aur Class Teacher mein kya farak hai?” The role directory at `/help/role-guide` links role summaries to tasks. Switching the selected guide changes the subject of the conversation. The server still decides which dashboard, ticket channel and records a user can access.

### Coverage

- All 28 templates have a three-language introduction, suggested tasks and a public reference. The task index contains 35 version-checked Help Center workflows and 59 additional task instructions. Thirteen product FAQs remain available.
- 82 workflows have a default permission check, with 321 matching role and task pairs. The remaining 12 guides cover topics such as recovery or switching workspaces. The catalog describes common tasks. It does not enumerate every low-level permission or predict a school's overrides.
- The browser normalizes terms across scripts, corrects distinctive spelling mistakes, weighs concepts by frequency and retrieves relevant instructions. It can combine two tasks, compare roles, list default capabilities and explain unavailable actions. Named roles and role choices never grant access. Only reviewed product topics can reach the existing separate developer preview.
- Unknown or ambiguous questions use clarification, source links or a scope reminder. New lookups cover HTTP 401, 403, 429, 500 and 503. Check the selected guide if a short follow-up is ambiguous. Clear chat resets role and conversation state.

### Checks completed locally

| Check | Result |
| --- | --- |
| Assistant and preview suites | 328 passed in six files. This includes 50 English, 50 Hindi and 50 Hinglish regression questions with expected topic and language. |
| Permission parity | Compared the public task map with the repository role templates. Tested all 28 × 82 combinations in three languages, including unsupported tasks. |
| Chromium browser checks | Two passed at 1366 × 768 and 375 × 667. Checked role selection, comparison, restricted actions, Hindi replies, reset, working citations and directory anchors. |
| Web TypeScript and changed-file ESLint | Passed. |

The 150 regression questions were used during development. They are not an independent accuracy measurement. Real school overrides, signed-in end-to-end flows and a separate held-out evaluation remain rollout checks. An external model benchmark remains conditional on provider approval. No live provider or paid requests were needed for Phase 2.

### Phase 3 — published school information

On the marketing site, open **Product Guide → Find school**. Search by school name, optionally followed by a city, or use the exact website domain. Confirm the address, domain and campus. The directory inspects up to 24 name or domain candidates and shows up to eight matches. Use the domain to narrow a broad search. A participating school website starts with its own school selected and limits changes to its campuses. Changing the selection clears prior turns, role and pending answers.

The [public endpoint](../../apps/web/src/app/api/v1/public/school-guide/route.ts) accepts a directory search or a selection and topic. The [school service](../../apps/web/src/server/marketing/public-school-guide.service.ts) checks active, verified routing, an active or trial school and a current published release. It binds each selection to the school, hostname and release. A new release requires another selection or reloading the school site. There is no answer cache. A release withdrawal prevents subsequent lookups. Earlier replies remain visible until chat is cleared.

- Published footer settings control contact and office hours. A visible branch directory provides campus contacts. Campus CMS details require a matching active branch code. School-wide and branch records stay separate.
- The public CMS supplies the admissions window, approved fee schedule and visible, current notices. A custom fee page gets a source link without inferred amounts. The chat shows up to five matching fee rows and three current notices. It leaves missing answers to the school office. Class and session filters run in the browser.
- The chat transcript stays in the browser. The endpoint receives the explicit search or the website, release-bound reference, optional campus key and topic. Production traffic requires the existing trusted client IP header. The endpoint limits each address to 40 requests per minute per process.

Local verification used two fictional schools named Lotus Academy in an isolated PostgreSQL database with the project schema. Checks covered Delhi and Noida, branch contacts and fees, admission dates, office hours, notices, source links, stale requests, drafts, suspension and republishing. Verify production routing and database policies on staging before rollout. The browser test uses synthetic responses by default.

### Phase 4 — verified personal lookups

Ask “Show my attendance” or “Mere bachche ki fees kitni pending hai?” in Product Guide. Confirm the school and campus, then choose **Open secure view**. A separate tab on the configured school portal uses the existing school sign-in, including any required second factor. Select **Check my access** and choose the student or class. The public role selector has no effect on authorization.

| Verified relationship | Read-only response |
| --- | --- |
| Parent with an active, verified child link and fee access | Outstanding issued invoices for the selected branch, or the latest verified payment with an uncancelled receipt. Receipt access also requires payment viewing permission. |
| Student with own access, or parent with academic access for a linked student | Latest published result in the selected academic session, excluding withheld results and unpublished versions. |
| Student with own access, or parent with attendance access for a linked student | Recorded, present and absent counts for finalized or locked daily attendance in the selected session. Other recorded statuses can make the total larger than present plus absent. |
| Teacher or Class Teacher with an active assignment and scoped attendance access | Most recent finalized or locked daily attendance date and number marked out of eligible students. The count measures completion of marking. |

The [portal page](../../apps/web/src/app/verified-support/page.tsx) accepts the public school release reference, domain, optional campus, topic and language. It displays private data only after an explicit request. The [lookup service](../../apps/web/src/server/marketing/verified-support.service.ts) rebuilds eligible choices on every request from the cookie session, current workspace, school release, branch, academic session, active relationships, feature entitlements and scoped permissions. Choice keys expire after at most one minute and are bound to the session and current access. Child and class identifiers never appear in the URL. The browser discards the view on blur, page hide, timeout, explicit hiding or sign-out. Closing the view leaves the underlying school session active. Sign out on shared devices.

The endpoint accepts same-origin JSON POSTs on the portal host. Responses use private, no-store caching. Only the secure view receives choices and summaries. The chat keeps a topic label for these requests. No chat text, ticket data or model prompt goes to the lookup service. An unavailable lookup directs visitors to check the account and school or contact the school office. No payment, receipt generation or academic edits are supported.

The local Sunrise demo exercises account sign-in, allowed and wrong-school lookups, separate child choices, student attendance and assigned-class attendance. The local demo had no qualifying fee receipts or published results during verification. Tests with synthetic records cover successful fee and result answers, scope changes and invalidation. Verify production domains and cookie settings on staging before rollout.

### Phase 5 — School Owner tools

Sign in as School Owner and open **Arclivo support → Owner tools** from the school portal. You can also ask “Aaj kitni fees collect hui?”, “आज की उपस्थिति बताओ” or “How many teachers are active?” The [panel](../../apps/web/src/features/marketing/product-assistant/OwnerPanel.tsx) sends the topic and workspace reference to the [owner service](../../apps/web/src/server/school/owner-assistant.service.ts). Summaries stay outside the chat history. They expire after a minute. Ticket and content forms expire after five minutes. Hiding the tab or closing the panel clears the view.

| Tool | Data and scope |
| --- | --- |
| Attendance | Today's finalized or locked daily attendance records in the selected academic session. The total includes other marked statuses alongside present and absent. |
| Fees | Gross payments verified today in the workspace timezone, split by currency. Refunds and outstanding balances are separate reports. |
| Staff | Active employees and teachers at their current branches. Schools with an HR feature or custom plan must have HR enabled. Legacy schools without either use employee directory access. |
| Subscription and storage | Whole-school current plan, status and period end, plus used, reserved, available and total storage. |
| My support tickets | The owner's five most recently updated ticket numbers and statuses. A draft from a summary starts with just the topic. Select a category, edit, review and explicitly confirm to send. |
| Public bot settings | Choose which of the five published topics visitors can see for this school across all branches. This requires website editing and publication rights. The settings affect the bot only. Existing public website pages remain unchanged. |

Branch summaries and tickets use the active branch or the set of authorized branches. Every request rechecks the cookie session, school, system Owner assignment, workspace reference and required permissions. The client cannot supply a target school or branch. Review receipts bind the normalized edits to the session and workspace. Saving visibility checks the previous settings, records an audit event and invalidates previous directory references. Sending uses the existing school support workflow and duplicate submission checks.

The [Owner browser check](../../tests/e2e/qa/support-owner.spec.ts) uses the isolated Sunrise school fixture at `http://127.0.0.1:3001` with `QA_OWNER_DEMO=1` and the QA school owner account variables. It checks the mobile layout, Hinglish routing, English controls and both previews. It blocks confirmation requests. [Service tests](../../apps/web/src/server/marketing/owner-assistant.test.ts) use simulated writes to cover successful confirmation, changed permissions, tampering, stale settings and branch boundaries.

### Phase 6 — Super Admin tools

Open **Arclivo support → Admin tools** in the platform dashboard after two-factor sign-in. Try “Show support queue”, “Visitor ke tickets dikhao” or “कितने टिकट लंबित हैं”. The [admin endpoint](../../apps/web/src/app/api/v1/platform/support/assistant/route.ts) verifies the admin origin, active platform cookie, recent second factor, Admin role, current workspace and operation permissions. Refresh a stale tab or sign in again if access changes.

| Tool | Behavior |
| --- | --- |
| Support overview | Open school, visitor and platform ticket counts, school escalations and questions awaiting replies. School cases use the latest public author. Reopened cases rejoin the queue. Visitor replies require a live 24-hour receipt. |
| School and visitor questions | Review the latest customer question and a suggested response, edit, review again and confirm. Specific how-to questions can use reviewed local role or Help Center guidance. The reviewer sees the matching source link. Local language templates cover sign-in, payment and diagnostic questions. The original channel and ticket revision are checked again. Visitors receive an in-app reply. Internal notes, CRM details and email addresses from the account are excluded. |
| Investigation access | From a pending school question, request a 30-minute branch check with a reason. The school and branch come from the ticket. A different authorized approver uses [Scoped support access](/platform/support-access) to approve or reject. The same page handles revocation. An approved request shows active and inactive branch counts only, within the granted scope. Every use goes through the audited support access service and requires an open matching ticket. |
| Review articles | Create drafts in the existing Knowledge Base. Review articles intended for the public Help Center and confirm publication, or withdraw them to review. Staff-only and school-only sources stay separate. The built-in role guides remain code-reviewed. |
| Daily limits | Review today's use and set caps on new visitor tickets, email notices and developer preview requests. Zero stops new use of that budget. Deployment limits and channel switches remain ceilings. Counters reset at midnight UTC. Load the previous limits, review and confirm to roll back. Versions and audit entries persist. |
| Quality report | Seven-day visitor volumes, replies, resolution, delivery failures, expired open receipts, overall ticket ratings and voluntary feedback by department and language. An unanswered chat can be flagged via **Still need help**. The counters contain no chat text or visitor identifier. To share a specific question, a visitor must submit a ticket. |

Apply [the migration](../../packages/database/prisma/migrations/20270524000000_assistant_controls/migration.sql) and regenerate the Prisma client before using this version. The budget lookup reads only the three daily caps. No provider key or paid model access is needed. The [QA browser check](../../tests/e2e/qa/support-admin.spec.ts) uses the isolated loopback QA site, `QA_ADMIN_GUIDE=1` and the fictional platform fixture. It blocks confirmation requests. [Service tests](../../apps/web/src/server/marketing/admin-assistant.test.ts) exercise the confirmation flows with simulated writers.

### Phase 7 — screenshot help and rollout

**Local diagnostics** accept a single static PNG or JPEG up to 5 MiB, 16 megapixels and 8192 pixels per edge. The browser scales the preview to at most 2000 pixels on its longest side. Users can pick a file, paste it into the composer or drop it into the conversation. Remove the image to continue with text only.

On Send the browser checks for a QR code locally. Only its type is retained. For other screenshots a dedicated worker uses bundled English OCR, with Hindi added for Hindi and Hinglish. It downloads assets from the site's own `/guide-ocr/` path. The image, filename and extracted text stay on device. Fixed signals include HTTP 401, 403, 429, 500, 503, login, OTP, payments, attendance and receipt issues. A caption can select a relevant issue or provide a support question. Keep the question editable on worker failure. Closing chat clears thumbnails. Removing a draft, hiding the page during a scan or leaving a draft for five minutes releases its canvas. OCR has a 45-second timeout.

**Handoff** uses the existing channel. The optional editable summary uses reviewed labels, device when known, and a step only when explicitly checked. It never copies a transcript or photo. Visitors choose their team and consent before submitting. School fee issues go to the school. Owners review school ticket drafts before confirming. Super Admin opens the existing support overview. The marketing feedback buttons record voluntary counts for helpful, unmatched, unresolved and stopped attempts. Closing a tab never casts a vote. These figures cannot measure silent abandonment.

**Rollout sequence**

1. Apply [the feedback migration](../../packages/database/prisma/migrations/20270525000000_assistant_abandoned_feedback/migration.sql) after Phase 6. Install with the frozen lockfile. Next copies pinned Tesseract assets into `public/guide-ocr/v1` during development and builds. Include the public directory in deployments.
2. Build with `NEXT_PUBLIC_SUPPORT_SCREENSHOTS=staff` to pilot on authorized Owner and Super Admin dashboards. Set the variable in the build shell or Compose interpolation environment. Changing a running container's environment alone has no effect. Production and staging default to `off`. Local Next development defaults to `all`.
3. Run the [browser checks](../../tests/e2e/qa/support-screenshot.spec.ts) with `all` on isolated QA. Review mobile and desktop behavior, error matches, permissions, the support report and ticket delivery before expanding to public visitors. Use `off` and rebuild or restore the previous image for rollback. Disable affected lookups immediately if privacy checks fail.

**Evaluation** used [50 new scenarios per language](../../apps/web/src/features/marketing/product-assistant/launch-cases.fixture.ts) with fixed expectations. The first run matched the expected next destination in 49/50 English, 47/50 Hindi and 48/50 Hinglish conversations. Department suggestions matched 47/48 unambiguous handoffs. The [test](../../apps/web/src/features/marketing/product-assistant/launch-evaluation.test.ts) checks routing, topic and refusal decisions. It does not grade the wording of each answer. Reviewing the misses also exposed a distinction between school fee invoices and subscription invoices. After fixes, this same set scored 150/150 and 48/48 as a regression check. These are synthetic examples, not measured production accuracy. Use fresh examples for the next independent evaluation.

### Maintenance

Update [role introductions](../../apps/web/src/features/marketing/product-assistant/role-guides.ts), [task instructions](../../apps/web/src/features/marketing/product-assistant/role-tasks.ts) and [public task mapping](../../apps/web/src/features/marketing/product-assistant/role-defaults.ts) together. Verify the permission used for each action in [the test fixture](../../apps/web/src/features/marketing/product-assistant/role-grants.fixture.ts). Keep the registry and fixture out of the client bundle. For Help Center changes, update the source date and all translations together.

Run `pnpm exec vitest run apps/web/src/features/marketing/product-assistant apps/web/src/server/marketing/assistant-preview.test.ts apps/web/src/server/marketing/public-school-guide.test.ts apps/web/src/server/marketing/verified-support.test.ts apps/web/src/server/marketing/owner-assistant.test.ts apps/web/src/server/marketing/admin-assistant.test.ts packages/permissions/src packages/support/src` and `pnpm --filter @arclivo/web typecheck`. With the test site running and `QA_APP_ORIGIN` set to its URL, run `pnpm exec playwright test tests/e2e/qa/support-role-guide.spec.ts tests/e2e/qa/support-school-guide.spec.ts`. The optional local `tests/e2e/qa/support-verified.spec.ts` test uses `QA_VERIFIED_DEMO=1` and the Sunrise student demo environment variables. Run it only on a loopback test server with the local fixture.

## Baseline before Phase 1

At `f8c3a3d3`, the public widget uses 13 FAQs and 21 reviewed workflows in English, Hindi and Hinglish. It keeps up to 30 turns in browser memory but passes only the previous topic to the matcher. The Gemini rewrite is a developer preview. Visitor tickets already support consent, department selection, replies and a latest-ticket receipt. See [visitor support](public-support.md).

The bundled [Help Center](../../apps/web/src/features/marketing/help-center/help-catalog.ts) has 35 non-preview articles. Fourteen lack a dedicated assistant workflow. Start with homework grading, workspace switching and recording attendance. The [documentation catalog](../../apps/web/src/features/marketing/documentation/docs-catalog.ts) also has 35 published entries. Review overlapping topics and availability before indexing them for answers.

All 68 tests in the four assistant and preview test files passed locally. Separate manual probes of the engine and department suggestion exposed these gaps. No tickets were submitted.

| Probe | Observed | Required behaviour |
| --- | --- | --- |
| “paise kat gye par fees pending h” | Pricing page and Sales suggestion | Ask about school fees vs Arclivo subscription. Offer signed-in school support for private fee issues or Billing for a subscription. |
| “Meri fees ki reciept kaise milegi?” → “android pe” → “download nahi ho rha” | Receipt guide → Android app overview → fallback | Keep receipt as the task and Android as the device. Ask whether the receipt is missing or the download fails. |
| “Login nahi ho raha” → “OTP nahi aa raha” → “ab bhi nahi hua” | Generic login advice twice, then fallback | Switch to the OTP flow. Skip tried steps and offer Technical support. Never request the code. |
| “mera ticket ka status batao” | Instructions to create a new ticket | Offer Latest ticket for a visitor or the signed-in ticket list for a school member. Explain the 24-hour browser receipt limit. |
