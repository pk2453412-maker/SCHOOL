# Arclivo School Cloud development rules

1. This is a multi-tenant enterprise SaaS platform.
2. PostgreSQL is the primary database.
3. Never introduce MongoDB or Mongoose.
4. Store files on the VPS persistent filesystem.
5. Never introduce external file storage without explicit approval.
6. Never create separate codebases for individual schools.
7. Never duplicate reusable ERP components.
8. Public school websites must be configuration-driven.
9. All schools share a common ERP architecture.
10. Verify authentication and authorization on the server.
11. Enforce tenant isolation on every tenant-specific operation.
12. Never trust client-provided role or permission values.
13. Never expose private student or staff documents publicly.
14. Maintain strict TypeScript.
15. Use reusable components and consistent naming.
16. Maintain a clean, premium, responsive UI.
17. Avoid excessive gradients, shadows, and unnecessary animation.
18. Never add fake working functionality.
19. Never hardcode production school data.
20. Never expose secrets in frontend code.
21. Validate external inputs.
22. Use transactions for critical financial operations.
23. Never break previously implemented functionality.
24. Inspect existing architecture before making modifications.
25. Run appropriate build, lint, type-check, and tests after every phase.
26. Maintain accurate technical documentation.
27. Never perform destructive migrations without explicit approval.
28. Keep application modules maintainable and scalable.
29. Clearly distinguish completed functionality from planned functionality.
30. Do not implement future phases prematurely.

## Shared UI and design-system rules

31. Always use the shared `@arclivo/ui` package for reusable application UI.
32. Do not duplicate buttons, tables, forms, dialogs, or page layouts.
33. Use semantic design tokens rather than component-specific color values.
34. Support light and dark themes for every new interface.
35. Keep typography and spacing consistent with the shared tokens.
36. Make every new page responsive.
37. Use the common `AppShell` for ERP pages.
38. Define navigation through typed configuration.
39. Hidden navigation items are not an authorization control.
40. Use the shared `DataTable` for record-management tables.
41. Use shared form fields and Zod validation; validate again on the server.
42. Provide loading, empty, and error states where data is presented.
43. Use semantic HTML, keyboard support, visible focus, and accessible names.
44. Respect reduced-motion preferences.
45. Avoid visual clutter, excessive gradients, and unnecessary animation.
46. Do not introduce a competing UI framework.
47. Do not present nonfunctional or simulated business actions as working features.
48. Keep development-only routes unavailable in production.
49. Keep ERP styling separate from public school website styling.
50. Preserve strict TypeScript and run focused tests for new behavior.
51. Preserve existing project functionality.
52. Clearly label fictional showcase data and keep it separate from production data.

## Database and tenant foundation rules

53. Use the shared PostgreSQL database and Prisma schema; never create a database or schema per school.
54. Run every tenant-scoped database operation inside `withTenantTransaction` and use only its transaction client.
55. Derive tenant context from authenticated server-side membership/domain resolution; never trust a browser-supplied school ID.
56. Keep the application database login non-owner, non-superuser, and without `BYPASSRLS`; test RLS with that actual runtime login.
57. Keep migration, runtime, platform-admin, and backup credentials separate; the runtime login must not inherit migrator, platform-admin, or backup roles, and privileged credentials must never reach web requests.
58. Enforce tenant-safe references with composite PostgreSQL foreign keys and RLS, not only application filters.
59. Validate JSONB settings, website content, navigation, themes, provisioning input, and audit metadata with strict schemas before writing.
60. Treat feature entitlements as subscription/module gates only; they never replace server-side authorization.
61. Keep audit logs append-only and exclude passwords, tokens, payment credentials, and unnecessary student/staff information.
62. Store only randomized relative keys and metadata in PostgreSQL; keep private files outside public/Nginx roots and require server authorization before any future download.
63. Keep provisioning internal until platform authorization exists; perform database provisioning transactionally and filesystem reconciliation separately.
64. Use atomic database-backed number series; never derive business numbers from row counts.
65. Do not run destructive migrations, database resets, or restore operations without explicit approval.
66. Keep development school fixtures fictional, reserved-domain-only, repeatable, and impossible to seed outside explicitly enabled development.
67. Never claim database isolation, migration success, or backup recoverability until verified against the actual configured PostgreSQL roles and VPS storage.

## Authentication and identity rules

68. Never trust browser-supplied role, membership, platform, branch, or school identifiers as authorization.
69. Derive school and platform identity from server-side verified membership/domain resolution.
70. Store only session and refresh token hashes in PostgreSQL; web cookies must be HttpOnly.
71. Use Argon2id through the maintained Argon2 implementation and rotate hashes on upgrades.
72. Use generic authentication failures and constant-boundary account checks to reduce enumeration and timing leaks.
73. Enforce account, credential, membership, and school status before creating a session.
74. Require TOTP for privileged platform accounts and reauthentication for credential changes.
75. Rotate sessions after authentication, refresh, branch context changes, and security-sensitive account changes.
76. Keep platform membership separate from school membership and never grant RBAC during authentication.
77. Use the shared UI components and Zod validation for authentication forms; validate again on the server.
78. Do not expose password reset, verification, or account provisioning tokens in logs or API responses.
79. Use `@arclivo/permissions` as the authorization source of truth; check permissions and resource scope on the server for every protected operation.
80. Derive school, membership, branch, and platform context from the verified server-side session; never trust client-provided authorization identifiers.
81. Default to denial. Keep planned permissions nonfunctional until their business service and resource policy are implemented and tested.
82. Keep each permission grant attached to its role assignment and scope; do not flatten role scopes in ways that widen access.
83. School-wide role administration requires school-wide authority; branch-only access must not expose all school members or mutate school roles.
84. Do not enable permission overrides, support access, or platform-role assignments until their authorized, time-limited, audited workflows exist.
85. Invalidate authorization versions transactionally after role or assignment changes; treat Redis only as a short-lived cache, never an authority source.
86. Require recent second-factor verification for critical role-management operations; do not make high-impact access changes based only on a stale session.

## Platform administration and reporting rules

87. Derive platform access from a verified platform session and active platform membership; school roles never grant platform access.
88. Enforce platform permissions in server services and routes; navigation visibility and custom database context variables are not authorization.
89. Use only `withPlatformTransaction` and the runtime database client for ordinary platform requests; never expose or use migration, platform-admin, or backup credentials in web requests.
90. Keep cross-school reports read-only, purpose-built, bounded, and limited to the minimum administrative fields; never expose arbitrary SQL execution, private tenant payloads, or private documents.
91. Treat database reporting functions as a data-access boundary, not a substitute for server-side authentication and permission checks.
92. Label current-state metrics, historical registration metrics, stored website/domain state, and collected infrastructure telemetry accurately; never infer historical state or claim live availability from stored metadata.
93. Return `UNKNOWN` or unavailable for unconfigured telemetry. Never invent host, storage, worker, backup, security, usage, subscription, or financial metrics.
94. Distinguish logical FileAsset metadata totals from physical VPS storage. Do not scan storage on dashboard requests or expose absolute paths.
95. Restrict platform diagnostics to the relevant platform permission and use bounded, read-only probes; never expose raw database contents, Redis keys, job payloads, or credentials.
96. Keep platform admin metrics and directories read-only until their separately authorized, audited business workflows are implemented and tested.

## Billing and financial integrity rules

97. Keep centralized ArclivoLabs SaaS billing separate from school student-fee collection.
98. PostgreSQL is the authoritative source for plans, subscriptions, invoices, payments, refunds, and financial history.
99. Represent money as integer minor units or exact database decimals; never use floating-point arithmetic.
100.  Calculate prices on the server from immutable plan/contract data; never trust browser-submitted amounts.
101.  Preserve issued invoice snapshots and financial records; use explicit voids, adjustments, and credit notes instead of silent edits or deletion.
102.  Version plan pricing and limits; never silently change an existing subscription's agreed price.
103.  Verify payment authenticity server-side; frontend success callbacks alone never mark an invoice paid.
104.  Verify Razorpay webhook HMAC against the exact raw request body and deduplicate by the provider event identifier.
105.  Keep provider credentials server-only; never store full card numbers, CVV, UPI PINs, or other payment instrument secrets.
106.  Keep recurring payment mandates disabled until provider configuration, customer consent, and tested lifecycle handling are present.
107.  Treat feature entitlements as module gates only; they never replace server-side user permissions or resource authorization.
108.  Enforce usage limits atomically in PostgreSQL; report unimplemented usage sources as unavailable, not zero.
109.  Keep subscription status independent from school operational status and preserve school data after expiry or cancellation.
110.  Require explicit authorization, audit history, and idempotency for payment allocation, manual verification, refunds, and reconciliation.
111.  Never claim payment, tax, invoice, or revenue workflows are production-ready until database roles, RLS, provider test mode, and relevant security tests are verified.
112.  Maintain one centralized ArclivoLabs SaaS billing engine; keep school student-fee collection separate.
113.  Treat PostgreSQL as the authoritative source for SaaS plans, subscriptions, invoices, payments, refunds, and financial history.
114.  Store monetary amounts as integer minor units or exact database decimals with explicit currency codes; never use floating point.
115.  Calculate payable amounts from server-stored plan and contract snapshots; never trust browser-submitted totals.
116.  Preserve issued invoice snapshots and financial history; correct them only through audited voids, adjustments, or credit notes.
117.  Version plans and preserve prior versions; never silently change an existing school's agreed price.
118.  Verify payments and captures server-side; frontend callbacks alone never settle invoices.
119.  Verify Razorpay webhooks against the exact raw body and configured secret, deduplicate provider event IDs, and handle retries/out-of-order events.
120.  Reconcile ambiguous provider state against trusted Razorpay APIs; never manufacture successful payments.
121.  Require independent authorization for manual payment verification and refund approval where policy demands separation of duties.
122.  Enforce tenant-safe financial references, authorization, and RLS for every school-specific record.
123.  Grant subscription features only as module entitlements; keep user/resource permissions separate and server-enforced.
124.  Fail closed for unknown usage and enforce quotas with atomic database reservations; never present unknown usage as zero.
125.  Preserve school records and private files when trials, subscriptions, or contracts expire.
126.  Store invoice PDFs and payment proofs in private persistent VPS storage and serve only after authorization.
127.  Keep Razorpay credentials server-only; never store payment instrument credentials or expose secrets in logs or responses.
128.  Keep recurring mandates disabled until provider capability, customer consent, merchant configuration, and lifecycle tests are verified.
129.  Use Razorpay test mode during development and never initiate live charges/refunds without explicit authorization.
130.  Keep taxes configurable and require approved supplier/customer data before claiming a GST-compliant tax invoice.
131.  Keep analytics definitions explicit and distinguish contracted recurring revenue, invoices, collections, refunds, taxes, and balances.
132.  Keep financial audit history append-only for ordinary application roles and exclude secrets and unnecessary personal data.
133.  Keep billing work within the centralized SaaS billing package; do not duplicate implementations per school.
134.  Label development demonstration plans as non-commercial and seed them only in explicitly enabled development.
135.  Mark unavailable integrations and unimplemented billing workflows as unavailable; never expose simulated successful actions.
136.  Verify plan versioning, payment idempotency, tenant isolation, RLS with restricted runtime roles, and financial integrity before production use.
137.  Preserve the existing authentication, tenant, storage, and permission architecture when extending billing.
138.  Maintain one centralized Next.js application for all customer domains.
139.  Never trust unvalidated Host headers or browser-supplied tenant identifiers.
140.  Verify custom-domain ownership before certificate or routing activation.
141.  Keep ownership, DNS, certificate, and routing states independent.
142.  Prevent domain takeover and preserve historical ownership records.
143.  Use strict normalized hostnames and centrally managed reserved platform names.
144.  Never issue certificates for unapproved or unverified domains.
145.  Use DNS-01 for wildcard certificates and HTTP-01 only for ordinary verified custom domains.
146.  Keep private certificate keys and DNS credentials outside ordinary application code and database records.
147.  Never expose arbitrary infrastructure commands or Docker socket access.
148.  Validate complete Nginx configuration before reload and preserve rollback safety.
149.  Invalidate domain cache entries immediately after lifecycle changes.
150.  Prevent cross-tenant public rendering caches and authenticated public caches.
151.  Keep authentication and tenant hostname routing separate.
152.  Enforce domain subscription limits atomically.
153.  Never fabricate DNS, certificate, routing, or infrastructure health status.
154.  Preserve ArclivoLabs existing DNS, email, website, and CRM records.
155.  Run domain security, routing, SSRF, and RLS tests after routing changes.
156.  Use one centralized customer support engine.
157.  Never create separate support systems for individual schools.
158.  Enforce ticket-level tenant isolation and resource authorization.
159.  Never expose internal support notes to customers.
160.  Store support attachments on private VPS storage and serve only through authorization.
161.  Require approved temporary support grants before sensitive tenant access.
162.  Never implement unrestricted school impersonation.
163.  Never expose passwords or authentication secrets.
164.  Preserve support ticket and status history.
165.  Use configurable, snapshot-preserved SLA policies.
166.  Never fabricate uptime, monitoring, or support metrics.
167.  Never expose unrestricted terminal execution or Docker sockets.
168.  Validate background job retries and preserve idempotency.
169.  Prevent duplicate notifications and support escalations.
170.  Preserve backup and incident verification history.
171.  Use common reusable UI components and responsive themes.
172.  Audit sensitive support operations and redact private log data.
173.  Preserve previous application functionality.
174.  Run security tests after support changes.
175.  Report unfinished support and operations functionality honestly.

## Permanent website rendering rules

176. Maintain one centralized Next.js website rendering engine.
177. Never create separate Next.js projects for individual schools.
178. Store website configuration in PostgreSQL.
179. Store actual website media on persistent VPS storage.
180. Keep ERP and public website styles independent.
181. Use the centralized component registry.
182. Never execute arbitrary database-stored code.
183. Validate every website configuration.
184. Use stable component keys and component versions.
185. Keep templates reusable and versioned.
186. Never overwrite school customization silently.
187. Keep draft and published content separate.
188. Never expose draft content publicly.
189. Enforce website-specific authorization.
190. Prevent cross-school media references.
191. Never automatically publish private student information.
192. Maintain tenant-isolated caching.
193. Use verified hostname resolution.
194. Support mobile responsiveness and accessibility.
195. Optimize website performance without fabricated measurements.
196. Preserve previous phase functionality.
197. Test every new component.
198. Never fabricate publication or performance results.
199. Avoid unnecessary third-party dependencies in the website rendering engine.

## Phase 12 — Visual Website Builder Rules

200. Use one centralized visual website builder for all schools.
201. Render builder previews and canvas using the shared Phase 11 website renderer.
202. Derive visual builder forms and component cards directly from the central component registry.
203. Store all school website designs as validated database configuration rather than generated code.
204. Use VPS local storage exclusively for website builder image uploads and media management.
205. Isolate public school website styling and editor chrome styles completely from the ERP design system.
206. Build component property inspectors from registry schemas rather than handwritten per-component forms.
207. Never inject or execute arbitrary school-supplied JavaScript, raw HTML, or arbitrary CSS from website builder fields.
208. Keep draft website configurations strictly separated from published releases.
209. Never publish a website automatically during draft autosave or checkpoint creation.
210. Scope editor state, drag-and-drop stores, saved sections, and media libraries strictly to the verified authorized school or assigned website context.
211. Never expose private school ERP student, staff, or financial files through the website media picker.
212. Enforce subscription page limits, premium component entitlements, saved-section/complexity bounds, and storage quotas server-side inside transactions.
213. Prevent concurrent editing overwrites through explicit optimistic version locking and conflict recovery dialogs.
214. Maintain bounded deterministic undo/redo history strictly on editable document state without polluting history with transient UI state.
215. Never delete media assets still referenced by active published website releases when editing or removing draft sections.
216. Provide keyboard and accessible button alternatives for all essential drag-and-drop and section reordering operations.
217. Persist draft changes to real PostgreSQL models via authenticated versioned builder APIs rather than treating client storage as production truth.
218. Never present simulated or failed autosave operations as saved states.
219. Preserve all Phases 1–11 foundations without rewriting core tenant, authentication, RBAC, billing, domain, support, or Phase 11 rendering architecture.
220. Cover drag-and-drop, history, autosave conflict resolution, schema inspector fields, responsive overrides, entitlements, and security sanitization with automated tests.
221. Keep builder tools usable across desktop, laptop, tablet, and responsive mobile drawers.
222. Report exact verification commands, passing/skipped suites, and any environment blockers transparently without fabricating test or browser runs.
223. Create automatic recoverable draft checkpoints before destructive template applications or structural replacements.
224. Strip tenant-specific media identifiers automatically before promoting a reusable section to platform-wide availability.

## Phase 13 — Component Library, Templates & Design System Expansion Rules

225. Register every school website component centrally in `@arclivo/website-builder` with a stable key, version, `.strict()` Zod schema, default configuration, editor metadata, preview thumbnail, and explicit renderer mapping.
226. Reuse shared layout, card, carousel, timeline, document link, map embed, and motion primitives instead of duplicating layout or safety code across components.
227. Never store executable React code, arbitrary JavaScript strings, or customer-injected global CSS inside PostgreSQL metadata or template records.
228. Keep header, footer, section, and template customizations strictly scoped to the school website root without modifying central ERP styles.
229. Never create separate Next.js projects, separate deployment pipelines, or generated source files when schools adopt or switch website templates.
230. Never count placeholder stubs or simple color tweaks as distinct registered components or completed templates.
231. Provide real, validated public configuration and accessible keyboard/contrast behavior across every component variant.
232. Respect user `prefers-reduced-motion` preferences and provide pause/stop controls on carousels, sliders, and tickers.
233. Allow only verified public HTTPS Google Maps or OpenStreetMap embed URLs (never arbitrary raw `<iframe>` HTML) and fall back to a clean directions link when unavailable.
234. Prevent fake form submission responses, fabricated parent testimonials, fake countdown scarcity tactics, or false board accreditation claims on templates and sections.
235. Enforce subscription plan entitlements and per-school DB overrides on restricted components and templates inside server transactions without removing already-published release sections on downgrade.
236. Maintain immutable `WebsiteRelease` snapshots and version migration adapters (`migrateSectionEnvelope`) so component upgrades remain backward compatible.
237. Never auto-overwrite active school website drafts or published releases when a platform template version is updated; create an automatic draft checkpoint before confirmed template replacement.
238. Enforce `DRAFT | ACTIVE | DEPRECATED | ARCHIVED` component lifecycle rules and guard against broken references on active websites.
239. Use VPS local storage paths and published visibility rules exclusively for public downloads, media libraries, and optimized component thumbnails.
240. Isolate per-user/per-school favorites (`website_component_favorites`) and per-school entitlements (`website_component_entitlements`) with PostgreSQL `FORCE ROW LEVEL SECURITY`.
241. Validate every component and every template page automatically in CI across mobile and desktop viewports (`generatePhase13InventoryManifest()`, zero `incompleteComponents`).
242. Expose unified component library management (`/admin/websites/components`) and template galleries (`/admin/websites/templates`, `/portal/website/templates`) backed by authenticated APIs.
243. Gate all `/dev/website-builder/*` component and template showcases with production `notFound()` checks.
244. Never expose private school ERP student records, staff contact files, or unpublished draft media in public website directories or templates.
245. Keep public admission forms and newsletter sections non-deceptive until their secure Phase 14 backend workflows exist.
246. Audit every component's responsive wrapping cleanly from `360px` through `1920px` without horizontal page overflow.
247. Ensure external outbound links validate URL schemes and attach safe `rel="noopener noreferrer"` attributes when opened in new tabs.
248. Update component library documentation, inventory reports, and automated regression suites cleanly alongside every newly registered component or template.
249. Report exact manifest counts, post-final-edit test suite outcomes, and any offline/database runtime blockers transparently without fabrication.

## Phase 14 — Website CMS, Dynamic Public Pages & Online Intake Rules

250. Use one centralized CMS (`@arclivo/cms`) and one shared dynamic public rendering architecture across all schools; never create per-school Next.js apps or route source files.
251. Maintain clear separation between design structure (`@arclivo/website-builder`) and structured CMS content collections so routine updates do not require visual editor changes or app redeployments.
252. Support all 26 canonical public page types plus nested detail paths (`/notices/[slug]`, `/events/[slug]`, `/gallery/[albumSlug]`, `/careers/[jobSlug]`) inside `(sites)/sites/[schoolSlug]/[[...path]]/page.tsx`.
253. Resolve every public CMS page, collection query, form definition, form submission, and upload using server-verified hostname resolution (`resolveVerifiedPublicSchoolContext`), never trusting client-provided `schoolId`.
254. Enforce strict separation between CMS content lifecycle (`DRAFT -> IN_REVIEW -> CHANGES_REQUESTED | APPROVED -> ARCHIVED`) and Phase 15 website release publishing; editing or approving CMS content does not alter live published snapshots unless consumed cleanly by an approved release.
255. Require separation-of-duties reviewer governance (`canUserReviewOrApproveRevision`) and immutable version snapshots (`cms_content_revisions`) for CMS approval workflows.
256. Store structured notice/event/editorial content as validated `RichTextDocument` JSON rendered through `RichTextSafeRenderer`; strip raw `<script>`, `<iframe>`, `<style>`, inline event handlers, and dangerous URL schemes cleanly.
257. Allow dynamic section `dataSource` bindings exclusively against allowlisted public CMS collections (`notices`, `events`, `gallery-albums`, `facilities`, `academic-programs`, `staff-profiles`, `achievements`, `testimonials`, `downloads`, `job-openings`) with bounded query limits (`<= 24`).
258. Never expose private school ERP records (enrolled students, attendance, payroll, internal staff contact files, applicant submissions, or private resumes) through public CMS endpoints, public RLS policies, or Platform Website Designer CMS views.
259. Require explicit `PublicationConsentRecord` verification (`VERIFIED` or `NOT_REQUIRED`) before delivering student or community gallery media publicly, and purge cached website output when consent is revoked.
260. Validate uploaded applicant and CMS media files via magic-byte binary inspection (`inspectUploadedFileSignature`) in `@arclivo/storage` and quarantine private application/career/alumni/draft files in tenant-isolated private VPS storage buckets.
261. Serve private admission application attachments and career resumes strictly to authenticated staff holding `school.admission_applications.view_documents` with mandatory audit logging.
262. Block high-risk government ID, bank account, credit card, medical, religion, and caste keys (`assertSafeAdmissionFormFields`) on public dynamic admission form definitions.
263. Protect every public form submission, upload, and tracking status check against spam and abuse via hidden honeypot fields (`website_hp`), per-IP rate limiting, strict Zod schemas, and SHA-256 idempotency digests.
264. Generate unguessable applicant tracking tokens (`generateApplicationTrackingToken`), store only SHA-256 hashes, verify via constant-time equality, and enforce expiration dates cleanly.
265. Guarantee non-enrollment boundary separation on online admission applications (`CHECK ("enrollment_converted" = false)` and `buildPhase17AdmissionHandoffPayload`) until future Phase 17 Admissions & Student Enrollment implementation.
266. Defend all CMS and admission CSV exports against spreadsheet formula injection (`escapeCsvCell`) and sanitize imported CSV teacher rows safely (`parseCsvRowsForImport`).
267. Allow only verified `https:` YouTube (`youtube-nocookie.com`) and Vimeo (`player.vimeo.com`) URLs or quota-enforced VPS videos with click-to-load previews; block arbitrary iframe embeds.
268. Keep video/media background workers (`arclivo-cms` in `@arclivo/cms/jobs`) idempotent and PII-free without fabricating SMTP notifications when mail env configuration is absent.
269. Isolate every CMS, approval, media consent, form, enquiry, application, and registration table with PostgreSQL `FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`.
270. Enforce permission-filtered CMS portal navigation (`SCHOOL_CMS_NAVIGATION_ITEMS`) and API guards (`runSchoolCmsTransaction`) across all 26+ CMS and intake views.
271. Never invent fictional school statistics, fake parent reviews, unverified board affiliations, or artificial admission countdown urgency.
272. Maintain bilingual/multilingual readiness (`supported_locale` + `resolveLocalizedCmsValue`) with predictable default-locale fallback.
273. Update all Phase 14 architecture/security/testing docs alongside CMS features.
274. Verify TypeScript checks, unit/DOM/security suites, syntax transpile checks across every modified workspace file, and explicitly document any offline PostgreSQL/Redis/build/Playwright blockers.

## Phase 15 — Website Publishing, Release Control, Rollback & SEO Rules

275. Maintain one centralized website publishing engine across all schools (`@arclivo/website-builder/publishing` and `apps/web/src/server/publishing/`).
276. Never create separate Next.js applications or deployments when individual schools update or publish website designs.
277. Keep PostgreSQL as the authoritative database for release state, approvals, schedules, SEO configuration, redirects, and audit logs.
278. Store all public and private website media exclusively on persistent VPS local storage (`@arclivo/storage`).
279. Keep published website releases strictly immutable (`website_releases`); never resolve live school routes from mutable draft pages.
280. Never expose draft website content, unpublished CMS drafts, or private applicant submissions publicly.
281. Enforce explicit publication and approval authorization (`school.website.publish`, `school.website.approve_publication`, `platform.websites.publish`), separating designers from publishers.
282. Bind every publication approval cryptographically to the exact candidate release `validationHash` and invalidate stale approvals after draft edits.
283. Activate releases through atomic PostgreSQL advisory-locked switching (`website.publishedReleaseId`) alongside `PublicationOutboxEvent` persistence.
284. Preserve the currently active live release untouched whenever pre-publish validation or activation fails.
285. Never silently overwrite historical published versions during publication or rollback (`SUPERSEDED` history preserved).
286. Validate rollback eligibility cleanly across component compatibility, storage integrity, and publication consent before activating any prior release.
287. Never restore revoked public media (`consentStatus = 'REVOKED'`) during normal publication or historical rollback.
288. Generate canonical URLs exclusively from verified primary domain records (`normalizeCanonicalHostname`), never untrusted host headers.
289. Generate strictly tenant-isolated `/sitemap.xml` responses excluding drafts, private intake routes, `noindex` pages, and redirect sources.
290. Protect private ERP, portal, preview, and application routes with server authentication and RLS independently of `/robots.txt`.
291. Prevent redirect loops, excessive redirect chains (> 3 hops), reserved-path overrides, and open protocol-relative redirects (`WebsiteRedirect`).
292. Prevent cross-tenant Redis cache leakage via school-scoped cache keys (`websiteCacheKey`, `websiteSeoResourceCacheKey`).
293. Use targeted tenant cache invalidation (`invalidatePublishedWebsiteCache(schoolId)`) after publication, rollback, unpublish, SEO edits, redirect changes, or consent revocation.
294. Never fabricate Lighthouse, Core Web Vitals, Google ranking scores, verified Search Console status, or synthetic traffic numbers.
295. Never claim SEO checklists, previews, or internal scores guarantee search engine rankings.
296. Keep first-party website analytics aggregate and privacy-conscious (`website_analytics_daily`) with no persistent visitor fingerprinting or query secret storage.
297. Preserve append-only publication lifecycle events (`website_publication_events`) and audit logs (`audit_logs`).
298. Preserve all Phase 1–14 security, tenancy, billing, domain, support, visual builder, and CMS foundations.
299. Run security, SEO, rollback, multi-school isolation, and UI tests after every change to website publishing or SEO pipelines.
300. Report verified test/build results and any unverified database, Redis, Playwright, or workspace-link blockers honestly without fabrication.

## Phase 16 — Common School ERP Portal & Role-Based Dashboard Rules

301. Maintain one centralized school ERP application codebase, database, authentication system, RBAC engine, and layout (`SchoolPortalLayout`); never create separate apps or layouts per school or role.
302. Keep PostgreSQL with `FORCE ROW LEVEL SECURITY` (`app.current_school_id`) as the authoritative persistence layer for workspace preferences, dashboard layouts, notifications, and metrics.
303. Store school branding and portal media assets on persistent VPS local storage (`@arclivo/storage`); serve only verified public `BRANDING`/`WEBSITE` assets and never expose private documents or storage disk paths.
304. Resolve `SchoolWorkspaceContext` exclusively on the server via `resolveSchoolWorkspaceContext` inside verified tenant transactions; never trust browser-supplied `schoolId`, `branchId`, `roleIds`, or `permissions`.
305. Enforce strict branch ownership and `"All branches"` = `"All authorized branches"` semantics across workspace context, dashboard metrics, activity timelines, calendar feeds, notifications, and search.
306. Enforce per-user academic session switching (`user_workspace_preferences`) with explicit historical/locked session banners without ever mutating global `AcademicSession.isCurrent`.
307. Filter sidebar navigation and modules through the centralized `erpModuleRegistry` checking RBAC grants/denies, subscription entitlements, school suspension status, and implementation maturity.
308. Keep `PLANNED` ERP modules and `future.*` dashboard widgets strictly inaccessible (`PLANNED_MODULE` / `MetricUnavailableState`) regardless of subscription plan flags.
309. Drive all role-based dashboards through `dashboardWidgetRegistry` (`21` PostgreSQL-backed active widgets, `18` registered planned widgets) and `dashboardPresetRegistry` without duplicating per-role engines.
310. Never fabricate metrics or display `0` for unavailable/unimplemented ERP data; return typed `MetricResult` (`AVAILABLE | UNAVAILABLE | ERROR`) with explicit definitions and server-enforced access filtering.
311. Validate and persist dashboard widget customizations strictly against user permissions, branch scope, and plan entitlements; reject unauthorized widget injection server-side (`403` + audit event).
312. Apply dashboard date filters only to time-bound widgets (`supportsDateFilter: true`) using the school's configured IANA timezone; bound custom ranges (`<= 366` days).
313. Keep Arclivo SaaS subscription billing separate from school student-fee accounting and never expose platform-wide revenue metrics in school workspaces.
314. Keep public website theme styling strictly isolated from the shared ERP design system tokens (`#F8FAFC`/`#FFFFFF`/`#4F46E5` light, `#09090B`/`#18181B`/`#818CF8` dark).
315. Isolate Redis dashboard caches with `dashboardCacheKey` encoding environment, `schoolId`, branch scope, academic session, date range, and permission+branch scope hash; clear client TanStack Query caches and invalidate server caches on workspace/membership transitions.
316. Restrict Global ERP Search (`executeGlobalErpSearch`) to explicit allowlisted providers, indexed bounded queries, sliding-window rate limits, sensitive credential blocking, and server-side RBAC/branch filtering.
317. Scope Central Notifications (`school_notifications`) strictly to `recipient_user_id` + active `school_id`, sanitize all `actionHref` paths to internal relative URLs, and protect all private user alerts.
318. Keep pending actions (`/portal/tasks`) bound directly to authoritative approval/intake/billing/support/setup workflow states rather than mutable unrelated checkboxes.
319. Enforce delegation boundaries and prevent cross-school or platform Super Admin privilege escalation in school user invitations, role assignments, and member activation/suspension.
320. Preserve responsive mobile-to-desktop layouts (`360px`–`1920px`), `motion` reduced-motion accessibility, keyboard navigation (`Ctrl/Cmd+K`), and semantic color tokens across light/dark modes.
321. Protect `/dev/school-dashboard` behind `NODE_ENV !== "production"` (`notFound()` in production) and mark all demo metrics explicitly as fictional demonstration data.
322. Maintain backward compatibility with all Phases 01–15 security, tenancy, billing, domain, support, visual builder, CMS, and SEO modules.
323. Report honest test execution, type-check, syntax verification, and any unverified live PostgreSQL/Redis/dependency/build blockers without fabrication.

## Phase 17 — Student Management, Admissions Conversion, Guardians & Lifecycle Rules

324. Maintain one centralized student management system; never create separate codebases per school.
325. Use PostgreSQL as the authoritative database with composite tenant keys and `FORCE ROW LEVEL SECURITY`.
326. Store student photographs and documents privately on VPS storage (`@arclivo/storage`); serve only through authenticated permission-checked handlers.
327. Maintain permanent student identities (`students`) across academic years; never create a new master student record per session.
328. Keep academic enrollments (`student_enrollments`) separate from student master identities.
329. Preserve historical academic session enrollments, status changes, and certificate snapshots (`ON DELETE RESTRICT` on critical historical links).
330. Generate admission numbers via concurrency-safe `NumberSeries` / atomic sequences; never derive admission numbers from row counts.
331. Prevent duplicate online application-to-student conversions through unique `source_application_id` constraints and row-level locking (`SELECT ... FOR UPDATE`).
332. Verify active non-revoked guardian relationships and explicit relationship scopes before provisioning or exercising parent portal access.
333. Never use default shared passwords for students or guardians; use expiring activation invitations (`createSchoolInvitation`).
334. Never automatically publish student profile photographs to public school website galleries or public assets.
335. Enforce child-data privacy by excluding Aadhaar numbers, caste, religion, medical details, and other sensitive attributes by default.
336. Enforce `activeStudents` subscription quota atomically via PostgreSQL advisory locks (`pg_advisory_xact_lock`) and usage reservations; never delete existing students on downgrade.
337. Keep retired, transferred, withdrawn, and graduated historical student records intact rather than cascading deletes.
338. Validate and sanitize every CSV and Excel (`.xlsx`) import without executing spreadsheet formulas or macros, preserving leading zeros, and without auto-creating active user logins.
339. Restrict exports with field-level authorization, CSV/Excel formula neutralization (`'`), private VPS archival, and audit logging.
340. Generate official student ID cards and certificates through reviewed templates, immutable snapshots, approval workflows, and revocable minimal-disclosure QR references.
341. Reuse existing Phase 04 authentication, Phase 05 RBAC keys (`students.*`, `admissions.*`, `guardians.*`), Phase 14 admission intake, and Phase 16 portal shell.
342. Populate dashboard widgets and reports strictly from actual PostgreSQL counts; never fabricate future attendance, fee, examination, or homework metrics.
343. Maintain responsive light/dark enterprise UI (`StudentTable`, `StudentAdmissionWizard`, `StudentProfile`, `BulkImportWizard`).
344. Preserve all Phases 01–16 platform, security, billing, website, CMS, publishing, and common ERP portal capabilities.
345. Run multi-school isolation, guardian access, signature, conversion, and UI regression tests after student lifecycle changes.
346. Keep audit logs PII-free (`entityId` instead of student names/sensitive metadata keys).
347. Report honest verification results, offline test coverage, and infrastructure/database blockers transparently without fabrication.

## Phase 18 — Enterprise Teacher, Staff, Recruitment & HRMS Rules

348. Maintain one centralized HRMS across all schools (`@arclivo/hrms`, `apps/web/src/server/hrms/`); never duplicate HR applications or codebases per school.
349. Keep teachers (`is_teacher = true` + `teacher_profiles`) inside the same permanent `employees` master identity as all non-teaching staff; never create disconnected identity tables for teachers.
350. Protect all 40 HRMS PostgreSQL tables with composite tenant keys and `ENABLE`/`FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`.
351. Preserve permanent employee records across tenures and separations (`ON DELETE RESTRICT`); record rejoining via new `employment_records` rather than deleting or overwriting history.
352. Generate employee codes atomically through `nextTenantNumber` (`allocateHrmsSequence`); never compute codes from table counts.
353. Prevent self-referencing and circular parent hierarchies in both `hr_departments` and `employee_reporting_assignments` (`assertNoCircularHierarchy`), and prevent deletion of referenced departments.
354. Keep organizational `hr_designations` strictly separate from system RBAC `roles`; titles such as `Principal` or `HR Manager` must never grant application permissions automatically.
355. Enforce both `staff` and `teachers` subscription quotas atomically with PostgreSQL advisory locks (`pg_advisory_xact_lock`); never delete existing employees on downgrade.
356. Gate employee wizard steps and employee profile compensation/banking views server-side by RBAC (`hr.compensation.*`, `hr.bank_details.*`, `employees.manage_accounts`), never relying on client tab hiding alone.
357. Extend Phase 14 `job_openings` and `career_applications` rather than duplicating recruitment intake; require CMS approval separately before public posting.
358. Validate every recruitment stage transition, prohibit unreviewed automated candidate rejection, and prevent duplicate candidate-to-employee conversions via row locking (`FOR UPDATE`) and unique constraints.
359. Track onboarding checklist completion through explicit evidence and verification tasks (`employee_onboardings` / `employee_onboarding_tasks`), never marking tasks complete automatically on employee creation.
360. Store private employee documents, photos, offer letters, ID cards, and certificates under private VPS storage (`writeHrmsPrivateFile`) validated by MIME/size limits and byte signatures; serve only via authorized endpoints.
361. Enforce `hr.compensation.*` storage exclusively in integer minor units (`BigInt` calculations, zero floating-point math) with non-overlapping effective dates; keep payroll runs and statutory deductions strictly out of Phase 18 (deferred to Phase 21).
362. Encrypt stored employee bank details (`employee_bank_details`) using AES-256-GCM, return masked `•••• <last4>` values by default, audit full reveals (`HRMS_BANK_DETAILS_DECRYPTED`), and block collection of card numbers, CVVs, or PINs.
363. Require explicit human approval for performance reviews and never penalize employees automatically using unimplemented student grades or attendance data.
364. Revoke school-scoped `school_memberships`, active `sessions` matching `active_school_id`, `employee_account_links`, and active `employee_identity_cards` immediately upon approved employee separation while preserving multi-school `users` rows.
365. Allow public promotion of active teachers solely through `DRAFT` `public_staff_profiles` reviews excluding private phones, addresses, compensation, banking, and employment records.
366. Issue employee ID cards and the 8 official letter/certificate types strictly via reviewed immutable snapshots and revocable minimal-disclosure QR references.
367. Sanitize all CSV/XLSX imports and exports against formula/macro execution and injection while preserving leading zeros and excluding unpermitted financial or bank fields.
368. Keep employee notifications, global search results (`teachers`/`employees`), dashboard widgets (`hr.*`), and audit metadata strictly free of bank numbers, compensation secrets, passwords, tokens, and banned keys (`staff`, `token`, `secret`, `password`).
369. Reject raw credentials, bank numbers, and documents in BullMQ `arclivo-hrms` background jobs (`hrmsJobPayloadSchema`).
370. Integrate only live HRMS metrics (`hr.employee_count`, `hr.teacher_count`, `hr.recruitment_open_positions`, `hr.pending_onboardings`, `hr.expiring_contracts`, `hr.pending_document_verifications`, `hr.department_breakdown`) while keeping Staff Attendance, Leave, Payroll, and Class/Timetable modules strictly `PLANNED`.
371. Guard `/dev/hrms` behind `NODE_ENV !== "production"` (`notFound()` in production) and preserve all Phase 01–17 tenant, security, billing, website, portal, and student workflows.
372. Update `.github/copilot-instructions.md` and `docs/` consistently whenever HRMS architecture, contracts, or permissions evolve.
373. Always report exact post-edit Vitest, type-check, syntax sweep, and offline DB/build blockers honestly without fabrication.

## Phase 19 — Enterprise Academic Management, Classes, Subjects & Timetable Rules

374. Maintain one centralized academic and timetable engine (`@arclivo/academics`, `apps/web/src/server/academics/`) across all schools and branches; never create separate academic codebases per school.
375. Reuse `AcademicSession`, `StudentEnrollment`, `Employee`, `TeacherProfile`, `Branch`, `FileAsset`, and `AuditLog` while adding only normalized Phase 19 tables protected with composite `(id, school_id)` FKs, `ON DELETE RESTRICT`, and `ENABLE`/`FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`.
376. Keep permanent reusable `grade_levels` and `subjects` separate from session-specific `academic_classes`, `class_sections`, `curriculums`, and `timetables`.
377. Reject all structural academic and timetable mutations against locked or archived academic sessions via `requireUnlockedAcademicSessionInTx` (`409 SESSION_LOCKED`).
378. When copying academic session setup (`copyAcademicSessionConfiguration`), copy structural templates only; never copy student enrollments, attendance, examination marks, or fee transactions.
379. Execute bulk and balanced section allocations (`bulkAllocateStudentSections`) inside transactional row locks (`FOR UPDATE` on `class_sections`) enforcing capacity without sensitive demographic selection bias.
380. Validate elective and language `subject_groups` min/max and incompatible combination pairs strictly server-side, modeling cross-section electives through explicit `teaching_groups` for conflict detection.
381. Never confuse section `class_teacher_assignments` or academic assignments with RBAC privileges; ERP permissions remain strictly managed through `school_role_assignments`.
382. Enforce explicit wall-clock minute intervals (`[startMinute, endMinute]`) and date bounds across shifts and period templates, rejecting overlapping periods and keeping breaks/lunch/assembly (`is_schedulable_teaching = false`) non-schedulable.
383. Separate private internal academic calendars (`INTERNAL`) and holiday overrides from approved public CMS site calendars (`PUBLIC_MIRROR`).
384. Implement all automatic timetable scheduling using the self-hosted seeded solver (`@arclivo/academics/solver`), reporting proven `INFEASIBLE`, `TIMED_OUT`, `PARTIAL`, and `CANCELLED` diagnostics honestly without ever relaxing hard constraints silently or calling paid external APIs.
385. Validate every draft edit, solver result, and publication gate through shared `validateTimetableVersion`, detecting teacher/room/group overlaps, unavailability, lab room/capacity mismatches, daily/weekly/consecutive caps, and cross-branch travel buffer gaps.
386. Protect draft edits with optimistic concurrency (`expectedLockVersion`), keep published timetable versions `is_immutable = true`, serialize publications (`FOR UPDATE OF t`), reject unresolved hard conflicts (`422 HARD_CONFLICTS_EXIST`), block overlapping concurrent publications, and archive immutable snapshot PDFs in private VPS storage.
387. Record single-day schedule changes and substitute teacher assignments exclusively via `timetable_overrides` and `substitute_teacher_assignments` preserving immutable base entries, and block unavailable or double-booked substitutes (`422 SUBSTITUTE_TEACHER_UNAVAILABLE`).
388. Surface live PostgreSQL academic metrics (`academics.class_count`, `academics.section_count`, `academics.subject_count`, `academics.room_count`, `academics.timetable_status`, `academics.teacher_workload`) while keeping Attendance, Leave, Fees, Homework, Examinations, and Payroll `PLANNED`.
389. Sanitize academic CSV/XLSX imports and exports against formula injection (`sanitizeSpreadsheetCell`), exclude PII/banned keys from audits, notifications, and BullMQ `arclivo-academics` payloads, guard `/dev/academics` with `notFound()` in production, and always report verification results and environment blockers truthfully.

## Phase 20 — Enterprise Attendance, Employee Time Tracking & Leave Management Rules

390. Maintain one centralized attendance & leave engine (`@arclivo/attendance`, `@arclivo/leave`, `apps/web/src/server/attendance/`) across all schools and branches; keep teachers and non-teaching staff unified inside the single `Employee` master record.
391. Isolate all 23 Phase 20 tables with composite `(id, school_id)` FKs, `ON DELETE RESTRICT` preservation, and `ENABLE`/`FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`.
392. Never treat `NOT_MARKED` student attendance as confirmed `ABSENT`, exclude `NOT_REQUIRED` holidays from denominators, surface `isProvisional` completeness ratios cleanly, and return `{ status: "UNAVAILABLE" }` when zero marked days exist.
393. Never fabricate missing employee check-out timestamps (`INCOMPLETE_CHECK_OUT` + `isIncompleteCheckout = true` + `lastCheckOutAt = null`), and calculate overnight shifts (`isOvernight || endMinute <= startMinute`) using full UTC date boundaries.
394. Keep student daily & period attendance reconciliation non-destructive (`reconcileDailyAndPeriodAttendance`), flagging contradictions without double-counting percentages or overwriting submitted records.
395. Trigger deduplicated `student_attendance_alerts` exclusively from `SUBMITTED` or `FINALIZED` attendance sessions (never from `DRAFT` edits or `NOT_MARKED` students).
396. Bind period-wise attendance strictly to Phase 19 `timetable_entries` and verify `teaching_group_members` enrollment before recording absences in elective groups (`409 NOT_IN_TEACHING_GROUP`).
397. Keep raw punch logs (`employee_attendance_events`) immutable and deduplicated by `(school_id, source, source_event_id)`; apply audited approvals via `attendance_correction_requests` to derived summaries only while checking `correctionWindowDays`.
398. Sign QR attendance challenges via HMAC-SHA256 (`createSignedQrChallenge`) with short expirations and zero credentials/PII, verifying tenant `schoolId`, revocation, expiration, and unique scan deduplication.
399. Authenticate hardware/simulated device gateway events (`/api/v1/attendance-devices/events`) with constant-time SHA-256 key checks inside tenant RLS transactions, revoke deactivated devices (`403 DEVICE_REVOKED`), and block `SimulatedDevAttendanceDeviceAdapter` & simulated devices strictly when `NODE_ENV === "production"`.
400. Track all leave balances and day durations using exact integer hundredths (`1 day = 100`, `half day = 50`) serialized with PostgreSQL advisory locks (`pg_advisory_xact_lock`) and idempotent `leave_balance_transactions` keys.
401. Enforce separation-of-duties leave approval (`assertSeparationOfDutiesApproval`), holiday/weekly-off exclusion (`calculateLeaveDaysBreakdown`), published Phase 19 timetable substitute slot detection on approved teacher leave, and reconciliation correction creation when cancelling leave inside finalized months.
402. Require explicit confirmation for unresolved exceptions during monthly finalization (`finalizeMonthlyEmployeeAttendance`), write deterministic `payroll_attendance_snapshots` with SHA-256 checksums for Phase 21 consumption without computing payroll/salaries/tax/payslips, and guard unlocked vs locked months with `attendance.reopen`.
403. Sanitize CSV/XLSX attendance exports against formula injection (`sanitizeSpreadsheetCell`), store generated PDF registers under private VPS `@arclivo/storage` buckets (`category = ATTENDANCE`), keep `/dev/attendance` guarded with `notFound()` in production, exclude PII from audit logs & BullMQ `arclivo-attendance` payloads, and always report honest post-final-edit results.
404. Maintain one centralized multi-tenant financial and payroll engine (`@arclivo/finance`, `@arclivo/payroll`, `src/server/finance/*`, `src/server/payroll/*`) backed by PostgreSQL as the authoritative database with composite `[id, schoolId]` foreign keys and `ENABLE`/`FORCE ROW LEVEL SECURITY`.
405. Keep school fee accounting, general ledger, income, expenses, and employee payroll logically and financially isolated from ArclivoLabs SaaS subscription billing (`packages/billing` / `billing_*`).
406. Perform all monetary calculations in exact `BigInt` integer minor units or PostgreSQL `BIGINT`/`Decimal` with consistent round-half-up arithmetic and single school currency validation; never use JavaScript floating-point math for authoritative money.
407. Never trust client-side checkout callbacks as proof of payment; verify hosted payment orders via raw-body HMAC signatures (`verifyHmacSha256`), replay protection (`school_payment_webhook_events`), amount/currency/merchant/tenant validation, and verified settlement before issuing receipts.
408. Never duplicate financial postings; enforce idempotency keys (`idempotency_key`), unique business keys (`invoiceIdempotencyKey`), and row locking (`SELECT ... FOR UPDATE`) on concurrent fee invoices, payments, allocations, period closings, refunds, and payroll disbursements.
409. Enforce strict double-entry accounting invariants (`Total debits = Total credits`) across every posted `AccountingJournal`, preserve immutable posted journals, journal lines, fee receipts, and payslips, and use linked reversal or adjustment entries rather than deletions or silent edits.
410. Never allow direct manual mutation of derived student fee balances, outstanding invoice amounts, general ledger balances, or finalized payroll totals; reject ordinary postings against `CLOSED` accounting periods without controlled audited reopening.
411. Prevent over-allocation of payments beyond invoice payable balances, hold verified overpayments separately as `StudentCredit` liabilities rather than earned income, enforce available refundable caps on `FeeRefund`, and keep security deposits as liabilities.
412. Require separation of duties and explicit RBAC authorization across discount/refund approvals, multi-level expense approvals (blocking self-approval), manual journal postings/reversals, period closings, and payroll preparation -> review -> approval -> posting -> disbursement.
413. Preserve historical effective-dated `EmployeeCompensation` and `SalaryStructure` versions, consume Phase 20 finalized `PayrollAttendanceSnapshot` records for proration without double-deducting unpaid leave or auto-deducting late marks, and preserve approved payroll snapshots by cryptographic hash.
414. Never hardcode unverified PF, ESI, PT, TDS, gratuity, or leave-encashment statutory rates; mark payroll runs `REVIEW_REQUIRED` (`STATUTORY_RULES_UNCONFIGURED`) and block finalization unless verified statutory rules or reviewed exemptions exist.
415. Separate payroll approval (`APPROVED`) and accounting recognition (`POSTED`) from actual disbursement (`PAID`), treat generated bank payment batch CSVs strictly as unconfirmed exports (`NOT_PROOF_OF_PAYMENT`), and keep live payment gateway execution (`FINANCE_GATEWAY_ENABLED=false`) and live payroll bank execution (`PAYROLL_BANK_EXECUTION_ENABLED=false`) disabled unless explicitly authorized.
416. Encrypt sensitive school/vendor/employee bank numbers with AES-256-GCM (`encryptSensitiveFinancialField`), never log secrets, payment credentials, or full bank numbers in audit logs or BullMQ payloads, keep receipts/payslips/exports in private VPS storage, keep `/dev/finance` returning `notFound()` in production, derive KPIs strictly from authoritative ledger/payment records, and verify all financial integrity and isolation tests cleanly after final edits.

## Phase 22 — Enterprise Examination, Marks, Grading, Report Cards & Result Management Rules

417. Maintain one centralized multi-tenant examination engine (`@arclivo/examinations`, `apps/web/src/server/examinations/*`) with all 40 examination tables isolated by composite `[id, schoolId]` foreign keys, `ON DELETE RESTRICT` preservation, and `ENABLE`/`FORCE ROW LEVEL SECURITY` bound strictly to `app.current_school_id`.
418. Keep examination patterns, grading scales, passing thresholds, component splits, and term weights configurable per school (`MARKS_BASED`, `GRADE_BASED`, `COMPETENCY_BASED`, `DESCRIPTIVE`, `WEIGHTED_TERM`, `THEORY_PRACTICAL`); never hardcode one education board's rules globally or multiply GPA/CGPA by universal constants like `9.5`.
419. Enforce deterministic integer hundredths arithmetic for marks/weights/percentages, preserve missing assessments (`null`) distinctly from `0` and `ABSENT`, disallow silent conversion of blank or `ABSENT` entries into `0` unless explicit school policy configures `absentScoredZero`, and classify incomplete compulsory papers as `INCOMPLETE` rather than `FAIL`.
420. Validate assessment component sums against subject maximums, reject duplicate components or marks exceeding maximums/disallowed negatives, restrict teachers strictly to active assigned class/subject scopes (`TeacherAcademicAssignment`), and lock approved marks behind DB triggers requiring audited `MarksCorrectionRequest` flows with revision snapshots (`MarksEntryRevision`).
421. Check examination schedule slots strictly against overlapping class papers, classroom/exam capacities, school `AcademicHoliday` ranges, and regular `TimetableEntry` slots; report unscheduled papers honestly on solver `INFEASIBLE` outcomes, never assign invigilators on approved Phase 20 `LeaveApplication` dates, and never exclude students from exams or admit cards solely because of unpaid school fees.
422. Bind `ResultApproval` and `ResultPublication` strictly to immutable `ResultVersion` hashes; never auto-publish upon calculation completion, enforce scheduled/cancelled publication validation, expose ONLY published results and report cards to authenticated `OWN` students or `LINKED` guardians with `canAccessAcademics = true`, keep admit card / report card QR verification strictly non-PII, require human confirmation for `PromotionRecommendation`, and guard `/dev/examinations` with `notFound()` in production.

## Phase 23 — Enterprise Homework, Digital Classroom & LMS Management Rules

423. Maintain one centralized multi-tenant LMS (`@arclivo/lms`, `apps/web/src/server/lms/*`) where all 43 `lms_*` tables enforce composite `[id, schoolId]` foreign keys, `ON DELETE RESTRICT` archival protection, PostgreSQL `ENABLE`/`FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`, and hard-delete prevention triggers on submissions, grades, quiz attempts, answers, results, and moderation events.
424. Derive digital classroom, lesson, homework, assignment, and quiz access strictly from active academic enrollments and `TeacherAcademicAssignment` rows (`TEACHER_ASSIGNED`), enforce read-only `LINKED_GUARDIAN` (`canAccessAcademics = true`) vs `SELF_STUDENT` ownership, keep unpublished drafts/courses/lessons hidden from students and guardians, and reject LMS edits against locked/archived `AcademicSession` records.
425. Sanitize all rich lesson blocks, assignment instructions, and discussion messages server-side (`sanitizeLmsRichText`, `sanitizeExternalResourceUrl`) removing `<script>`, `<style>`, `<iframe>`, inline `on*` attributes, and `javascript:` URIs; store LMS attachments, worksheets, audio notes, and videos in private tenant VPS storage (`private/schools/<schoolId>/lms/*`), validate upload signatures and quotas, and serve HTTP `Range` (`206 Partial Content`) slices without loading full video files into Node memory or enabling heavy synchronous transcoding.
426. Keep assignment and quiz submissions idempotent (`idempotency_key`), timestamp submissions server-side against `dueAt` and `gracePeriodMinutes`, preserve `SubmissionRevision` history across resubmissions and returns, enforce rubric criterion sum reconciliation in integer hundredths arithmetic (`toHundredths`), and block Phase 22 internal assessment synchronization whenever target `MarksSubmission` or `MarksEntry` rows are locked/approved.
427. Never leak `correctAnswerJson`, option `isCorrect` flags, or explanations in `/api/v1/school/lms/quizzes/[id]/start` or active quiz payloads; lock randomized question/option orders per attempt (`deterministicShuffle`), enforce server-authoritative `startedAt` and `deadlineAt` resistant to browser refreshes, grade objective items deterministically server-side, apply negative marking only when explicitly enabled, and honor `releaseAnswersMode` before exposing explanations.
428. Track explicit `StudentLessonProgress` completions separately from lesson opens and teacher syllabus coverage % (`SyllabusProgress`), exclude unrestricted adult-student private DMs, audit every discussion hide/lock action via `DiscussionModerationEvent`, escape CSV formula cells (`escapeCsvFormulaCell`) on tabulation exports, never invoke unapproved AI scoring or student profiling, and guard `/dev/lms` strictly with `notFound()` when `NODE_ENV === "production"`.

## Phase 24 — School Operations Management Rules

429. Maintain centralized tenant-isolated library, transport, hostel, inventory, procurement, asset, maintenance, and front-office workflows; do not create per-school applications or duplicate Student, Employee, Vendor, financial, identity, or storage models.
430. Run every tenant-scoped operations database query inside `withTenantTransaction`, enforce composite tenant-safe references and PostgreSQL `ENABLE`/`FORCE ROW LEVEL SECURITY`, and verify isolation with the restricted runtime login before claiming production isolation.
431. Derive school, membership, branch, and permissions from verified server context; never trust browser-supplied tenant or role values, and enforce branch-level access on every read and write.
432. Preserve inventory and circulation history with immutable ledger movements, transaction locks, idempotency, exact quantities, and integer minor-unit money; do not treat informational fines or estimates as posted financial balances.
433. Reuse existing students, employees, guardians, vendors, fee/accounting services, storage, notifications, and QR/barcode libraries; keep private documents under authorized persistent VPS storage and never publish private personal or student location data.
434. Do not claim Phase 24 is complete while any operations module, UI, authorization path, test, or runtime RLS verification remains unimplemented; label partial workflows and planned capabilities accurately.
435. Keep bibliographic title and edition records separate from physical copy records; preserve accession, loan, renewal, and reservation history after withdrawal.
436. Use database uniqueness and row locking to prevent duplicate active loans and duplicate reservation claims for one copy.
437. Enforce transport capacity per active service and applicable route segment inside PostgreSQL transactions; do not overbook based only on a browser count.
438. Restrict student stop, pickup, drop, and hostel-residency details to authorized staff and guardians with an active linked service.
439. Keep GPS providers optional; authenticate device events, reject replayed or stale events, expose freshness, and never describe simulated locations as live.
440. Keep vehicle documents private and verified separately from file upload; uploaded documents alone do not establish legal compliance.
441. Prevent overlapping active bed allocations with database constraints and transactional checks.
442. Treat boarding, drop-off, and hostel attendance as separate events; none of them alone authorizes a minor's release to an adult.
443. Require verified guardian or pickup-person authorization plus staff approval before issuing and recording student release passes.
444. Maintain inventory as an append-only quantity movement ledger with idempotent references and non-negative stock constraints.
445. Record transfers as balanced source and destination movements in one database transaction.
446. Preserve purchase requisition, quotation, approval, purchase-order, goods-receipt, and return history; enforce separation of duties.
447. Integrate operational charges and approved costs with the Phase 21 finance engine and prevent duplicate postings with immutable source references.
448. Keep maintenance, damage, and asset assignment histories append-only; retire records through state changes rather than deletion.
449. Limit visitor data to operational need, protect identification documents, and record check-in and check-out actor/time.
450. Keep operational dashboards based on bounded, tenant-scoped PostgreSQL queries and return unavailable when a metric source is not implemented.
451. Use configured in-app and SMTP notifications only; do not activate paid SMS, messaging, maps, GPS, or procurement providers without authorization.
452. Process imports and exports in bounded, idempotent jobs; sanitize CSV formulas and never execute spreadsheet formulas or macros.
453. Keep mobile flows responsive, accessible, and usable with keyboard scanners; camera access must follow an explicit user action.
454. Apply feature entitlements as module gates only; enforce permissions and resource scope independently for every server operation.
455. Do not seed real student, guardian, employee, vehicle, visitor, or vendor data in development fixtures.
456. Test concurrency, branch boundaries, student release authorization, negative-stock prevention, and RLS with the restricted runtime database role before claiming production readiness.
457. Document exact migration, worker, notification, finance, storage, and provider prerequisites; do not claim an integration that was not connected and tested.

## Phase 25 — Communication, WhatsApp, Email, SMS, Push & Unified Inbox Rules

458. Maintain one centralized multi-tenant communication engine (`@arclivo/communication`, `apps/web/src/server/communication/*`) backed by the 38 `comm_*` tables with composite `[id, schoolId]` foreign keys, `ON DELETE RESTRICT`, PostgreSQL `ENABLE`+`FORCE ROW LEVEL SECURITY` (`app.current_school_id`), and delete-prevention ledger triggers on status events, delivery attempts, consent history, and cost records.
459. Encrypt all provider secrets (`META_ACCESS_TOKEN`, `META_APP_SECRET`, `SMTP_PASSWORD`, `SMS_API_KEY`) using AES-256-GCM inside `comm_credentials`; never expose plaintext tokens in browser responses, worker/Redis job payloads (`assertNoSecretsInPayload`), logs, or audit metadata, and enforce outbound SSRF blocking (`assertSafeOutboundHost`) plus CRLF header-injection prevention (`assertNoHeaderInjection`).
460. Validate incoming Meta WhatsApp webhooks via timing-safe raw-body `X-Hub-Signature-256` HMAC-SHA256 verification resolved strictly from registered `webhook_endpoint_id` and `phone_number_id` bindings; never trust self-declared tenant IDs in webhook payloads, enforce the 24-hour customer-service window for free-form WhatsApp replies vs `APPROVED` templates, and reject out-of-order delivery status regressions (`resolveMonotonicDeliveryStatus`).
461. Keep paid SMS DLT gateways (`SmsDltProvider`) and Phase 29 mobile push (`MobilePushFoundationProvider`) fail-closed until valid school configuration and `COMMUNICATION_LIVE_DELIVERY_ENABLED="true"` exist; distinguish `PROVIDER_ACCEPTED` / `SANDBOX_SIMULATED` from verified recipient `DELIVERED` and auto-suppress hard bounces and complaints.
462. Enforce explicit consent (`WITHDRAWN`/`BLOCKED`/`PROMOTIONAL` requiring `GRANTED`), custody contact restrictions (`canReceiveNotifications`), multi-child announcement deduplication without merging distinct student-specific financial/exam contexts, and snapshot-bound campaign approvals (`snapshotHash`) alongside minor-unit `BigInt` budget caps.
463. Keep unified inbox internal staff notes (`comm_conversation_notes`) isolated from external dispatch (`assertExternalDispatchExcludesInternalNotes`) and guardian/student threads, mask student details on unverified/ambiguous inbox contacts, and block automated ERP outbox dispatches for unfinalized attendance, unpublished exam results, unverified payments, or withdrawn students.
464. Enforce dedicated `school.communication.send_emergency` permission for emergency broadcasts, sanitize CSV report formula cells (`escapeCsvFormulaCell`), guard `/dev/communication` with `notFound()` when `NODE_ENV === "production"`, and stop before Phase 26 until verification passes.

## Phase 26 — Enterprise No-Code Automation Engine, Visual Workflow Builder & BPA Rules

465. Maintain one centralized multi-tenant automation engine (`@arclivo/automation`, `apps/web/src/server/automation/*`, `apps/worker` queue `arclivo-automation`) backed by 24 `auto_*` tables with composite `[id, schoolId]` foreign keys, `ON DELETE RESTRICT`, PostgreSQL `ENABLE`+`FORCE ROW LEVEL SECURITY` (`app.current_school_id`), and immutable ledger triggers on execution checkpoints, execution events, attempts, approval decisions, and audit events.
466. Enforce strict DAG validation (`validateWorkflowGraph`) separating workflow publication (`PUBLISHED`) from live activation (`ACTIVE`), preserving published snapshots via versioned `AutomationWorkflowVersion` rows, and installing all 50 built-in templates strictly as inactive `DRAFT` workflows until tested and activated.
467. Permanently reject dynamic scripting (`eval`, `Function`, `require`, `process`, raw SQL, shell execution), sensitive variable keys (`password`, `token`, `secret`, `salary`, `payroll`, `bank_account`), and autonomous high-risk financial/academic bypass nodes (`transfer_money`, `disburse_salary`, `mutate_final_marks`, `publish_unapproved_results`, `modify_locked_attendance`, `release_child`, `delete_financial_history`).
468. Persist all workflow delays and event waits durably in `auto_wait_states` without sleeping Node.js worker threads, record node checkpoints in `auto_execution_checkpoints` to prevent re-executing completed steps on resume, and evaluate timezone-aware cron schedules authoritatively in PostgreSQL `auto_schedules` with bounded missed-run recovery (`SKIP_MISSED`, `RUN_ONCE_AFTER_RECOVERY`, `CATCH_UP_BOUNDED`, `MANUAL_REVIEW`).
469. Enforce human-in-the-loop separation of duties (`assertApproverAuthorizedForRequest`), cryptographic proposal snapshot verification (`proposedSnapshotHash`), and zero auto-approval on expiration (`EXPIRED`), while routing all automated messaging actions through Phase 25 `dispatchSingleOutboundInTx` (preserving consent, opt-outs, suppression, and minor-unit budgets) and deduplicating tasks idempotently on `/portal/tasks`.
470. Cap controlled `loop.for_each` iteration (`<= 200` items), `maxStepsPerRun`, recursive trigger depth (`eventDepth <= 3`), and school execution quotas via `AutomationExecutionLimit`, require non-Super-Admin revocable `AutomationServiceIdentity` credentials (`EXECUTION_BLOCKED` on revocation), and route `UNKNOWN_OUTCOME` failures to `auto_dead_letters` without blind side-effect replay.
471. Guard `/dev/automation` with `notFound()` in production (`NODE_ENV === "production"`), isolate Super Admin `/admin/automation` and `/api/v1/platform/automation` strictly to aggregate counts without school payloads, and stop cleanly after Phase 26 verification before Phase 27.

## Phase 28 — Role-Based Self-Service Portal Rules

472. Keep one centralized school portal and resolve student, parent, teacher, and employee workspaces from the authenticated server-side school membership; never trust a requested workspace name or identity ID as proof of access.
473. Derive student and employee self-service identities only from active `student_account_links` and `employee_account_links` scoped to the current user, school, and membership.
474. Derive parent access only from an active guardian account link and active, verified guardian relationships; enforce each relationship's academic, attendance, fee, and explicit default-deny document access flags for every child-specific operation.
475. Resolve teacher workspace access from verified school role grants and restrict classroom operations to the existing assigned class/subject services.
476. Keep workspace capabilities separate; teacher duties must not inherit private parent/child records, and student access must not inherit employee or financial capabilities.
477. Return only the minimum identity fields required for a self-service landing page; never expose salary, private contact details, unpublished results, or private document storage keys in workspace discovery.
478. Revalidate workspace membership, identity links, guardian relationship status, and resource scope on every protected read and mutation; do not use workspace navigation as authorization.
479. Clear client query caches after school, role, child, branch, or session switching, and avoid caching private self-service data in shared caches or service workers.
480. Use existing ERP business services for attendance, assignments, examinations, fees, payroll, communication, and documents; do not duplicate calculations or present a route as functional when its authorized service is not implemented.
481. Protect shared-device sessions and child privacy; do not put private identity data into URLs, analytics, notifications, or audit metadata.
482. Test identity-link revocation, guardian permission flags, teacher assignment boundaries, employee self-only salary access, and RLS using restricted runtime credentials before claiming production readiness.
483. Record Phase 28 capabilities as implemented, partial, unavailable, or unverified accurately and do not begin native Phase 29 work here.

## Phase 29 — Native Mobile Application Rules

484. Maintain one Expo React Native application for Android and iOS across all schools; never create school-specific apps or APKs.
485. Treat every mobile client as untrusted; enforce authentication, tenant context, RBAC, guardian links, assigned-class scope, and resource authorization on the server.
486. Do not treat mobile token issuance as usable authentication until protected APIs verify bearer tokens against active, unrevoked server sessions.
487. Store long-lived native credentials only in OS-backed secure storage; never place secrets in `EXPO_PUBLIC_` configuration, ordinary persistent storage, logs, or deep links.
488. Reuse existing Phase 28 business services and API contracts; do not duplicate attendance, assessment, fee, payroll, LMS, or communication logic in the client.
489. Clear private query state and pending work when school, role, child, branch, session, or account context changes; revalidate authorization during every sync.
490. Keep offline drafts non-authoritative and idempotent; never finalize attendance, submit homework, publish results, or execute financial approvals offline.
491. Keep push payloads minimal and non-sensitive; provider acceptance is not evidence that a user read a notification.
492. Request device permissions only when an authorized feature needs them; camera, barcode, and file selection must follow explicit user action.
493. Restrict private documents to authenticated, authorized server downloads; never expose storage paths or retain sensitive files unnecessarily on shared devices.
494. Do not claim Android/iOS builds, store compliance, device compatibility, performance, RLS isolation, or production readiness without the corresponding verified tests.
495. Preserve the centralized API, PostgreSQL, tenant, authorization, and web portal architecture; report mobile capabilities as implemented, partial, unavailable, or unverified.
496. Treat all scanned QR/barcodes and deep-link parameters as untrusted input; reject external URLs/script schemes and never authorize child release, financial approval, or record disclosure from barcode possession alone.
497. Enforce server maintenance (`503`) and minimum-supported mobile version (`426`/config) checks gracefully without discarding preserved user offline drafts or private session cleanups.
498. Isolate all offline drafts and temporary downloaded documents strictly per authenticated `(userId, schoolId)` tuple and purge sensitive caches immediately on sign-out, account switch, or session revocation.
499. Request only minimum necessary device permissions (`CAMERA`, `USE_BIOMETRIC`, `POST_NOTIFICATIONS`) on feature activation and remain functional when optional permissions are declined.

## White-label application distribution

500. Keep one Expo master, one common Next.js PWA engine, one API, and one PostgreSQL tenant architecture.
501. Generate a unique Android package and iPhone PWA identity for each school. Distribute them through verified school sites with separate installation actions.
502. Direct distribution must work without Google Play or App Store publication. iPhone installation uses the approved web app and Safari.
503. Preserve existing Android package and signing identity. Increase version codes for upgrades, verify the actual APK and its checksum, and require approval before publication.
504. Keep signing keys, build workspaces, and APK artifacts in appropriately isolated VPS locations. PostgreSQL owns release state.
505. Keep stable PWA origins, manifest identities and scopes. Review service worker and API compatibility before activation or restoration.
506. Preserve ERP authentication and permissions. Prevent cross-school asset or cache exposure. Respect the operating system’s installation prompts and normal security checks.
507. Keep event definitions distinct and report missing evidence as unavailable. APK requests, streamed responses, standalone launches, and authenticated activations measure different behavior.
508. Run restricted PostgreSQL integration and security checks. Report browser, signed APK, Android device and iPhone device verification separately.
509. Enforce granular `platform.mobile_apps.*` RBAC permissions in `mobile-apps.service.ts` (keeping `manage_signing` and `download_artifacts` strictly isolated without legacy fallbacks), check school subscription entitlements (`getSchoolFeatureEntitlements`), and never return signing keystore secrets or unredacted build logs.
510. Synthesize and validate binary image assets via `@arclivo/app-generator/assets` (`validateUploadedImageBuffer` rejecting SVG/scripts and mismatched MIME headers) alongside WCAG contrast checks (`evaluateBrandingContrast`) before persisting branding updates.
511. Bind white-label Android applications strictly via `brandedApp` (`EXPO_PUBLIC_SCHOOL_ID`/`EXPO_PUBLIC_SCHOOL_CODE`) across `auth.store.ts`, `school-select.tsx`, and `session-lifecycle.ts`, while enforcing custom-domain `schoolSlug` parity and isolated `arclivo-pwa-<slug>-` service worker caches in `loadSchoolPwaRelease` and `/app/[schoolSlug]/service-worker`.
512. Measure real host tooling via `runAndroidBuildPreflight()`; never claim native `.apk`, device installation, or Safari home-screen verification when JDK, Android SDK, `apksigner`, ADB, or physical iOS/Android test hardware is absent.
513. Enforce all 12 Section 30 granular permissions (`platform.mobile_apps.{manage_releases,approve_release,publish_release,withdraw_release,manage_distribution,bulk_update,analytics.view}` and `school.mobile_app.{view,download_qr,download_poster,analytics.view,request_update}`) separated strictly from non-admin roles (`TEACHER`, `STUDENT`, `PARENT`) and platform signing/artifact permissions.
514. Classify updates into `RUNTIME_UPDATE`, `PWA_UPDATE`, or `ANDROID_NATIVE_UPDATE` (`classifyUpdateImpact`) before triggering unnecessary APK rebuilds, keep bilingual English/Hindi download and update UI consistent, and preserve active released APKs + signing keystores during `cleanupExpiredHistoricalArtifacts`.

## Marketing website rules

515. Keep The Connected Campus styling scoped to the `(marketing)` route group; do not alter tenant website themes or ERP component tokens to match the marketing brand.
516. Keep public capability claims aligned with verified release evidence; label the school-branded mobile suite as an architecture preview until native signing and device verification are complete.
517. Public demo and contact forms must validate server-side, record explicit privacy consent, use idempotency for persistence, and show honest failure states when persistence is unavailable.
518. Do not publish draft or archived marketing articles in public lists, slug routes, metadata, or sitemaps.
519. Resolve marketing canonicals and social metadata from the configured `APP_URL`; do not substitute an unapproved production domain.
520. Use fictional, isolated datasets in marketing demonstrations; never connect them to or mutate live school tenants.
521. Preserve operational routing, authentication, authorization, tenant isolation, and individual school sites while changing public marketing routes.
<<<<<<< HEAD
522. Run every test that can mutate persistent records against the dedicated QA database, with its database marker and restricted runtime login verified before execution; never use production or the ordinary development database.
523. Treat NODE_ENV and loopback hosts as insufficient proof of test isolation. Validate the explicit QA environment, database name, port, allowed host, server address, database marker, instance ID, and login privileges.
524. Keep QA PostgreSQL, Redis, file storage, browser artifacts, and queue names isolated; never connect QA tests to production delivery, payment, DNS, publication, or build providers.
525. Give new features and regression tests stable IDs, add explicit feature mappings, and report unmapped features as untested.
526. Preserve skipped, blocked, flaky, and failed outcomes in generated QA reports; never count them as passes or disable existing tests to improve a result.
527. Keep fictional QA schools and role accounts separate from any existing demo school. Create them only through an authorized isolated fixture workflow, and verify role logins with the role's actual permissions.
528. Keep browser traces, videos, screenshots, and test results under ignored QA artifact storage, and redact credentials and private school information before sharing them.
529. Do not build the QA Control Center or automated production bug repair before their later phases; keep Phase 1 limited to the reusable test foundation.

## QA Phase 2 functional coverage rules

530. Keep every discovered feature, route, navigation entry, role, and UI control candidate in an explicit machine-readable coverage status; source discovery alone is NOT_TESTED.
531. Mark a feature PASS only when its reviewed applicable positive, negative, permission, persistence, and connected-workflow assertions pass; unit tests do not establish route or workflow readiness.
532. Use actual role registry keys and grants. Never substitute Super Admin credentials for another role or broaden permissions to make a test pass.
533. Test API contracts and persistent mutations only against the marker-verified isolated QA environment; if it is unavailable, continue independent non-database tests and leave database, app-login, and workflow coverage BLOCKED.
534. Treat dynamic and optional catch-all route patterns distinctly in route matching and keep stable feature identifiers unique across routes.
535. Discover UI controls for review, but never click unknown destructive, financial, publication, or external-delivery controls without an approved isolated scenario.
536. For reproducible defects, add a stable regression test, make a focused repair, rerun the affected test, and report whether the defect is in QA tooling or application behavior.
537. Report route, role, interaction, form, API, persistence, workflow, and permission coverage separately; do not combine them into a misleading coverage percentage.
538. Do not claim Phase 2 acceptance or begin Phase 3 while required role accounts, authenticated route checks, database operations, or connected workflow assertions remain blocked.
=======

## Phase 3 — Visual and document QA rules

522. Run stateful QA only after `pnpm qa:isolation:verify` has checked the live test database runtime role, isolated Redis DB, `storage/qa`, and loopback application origin; `localhost`, `NODE_ENV`, or a user-set flag alone is not isolation proof.
523. Require a fresh isolation attestation for visual browser scenarios, and block runs whose database configuration, app origin, runtime role, storage root, or Redis DB does not match the verified QA environment.
524. Keep all visual and document test records fictional; do not query production records, issue real certificates, change real payroll/finance records, publish customer websites, or write production file storage during QA.
525. Record every discovered route/template/section combination as passed, failed, blocked, or unlinked; never report unexecuted combinations as passed or count missing baselines as visual matches.
526. Keep screenshots and generated document evidence under `artifacts/qa/`; do not overwrite approved baselines during normal runs. Promote only an individually reviewed candidate with a recorded approver and reason.
527. Store the screenshot environment, browser, OS, viewport, DPR, theme, locale, fixture version, source revision, comparison threshold, and evidence references with every visual result.
528. Use the layout inspector for measured overflow, clipping, image, and actionable-control overlap findings; allow only narrow documented exceptions for intentional scroll regions and overlays.
529. Generate PDFs and PNGs through the actual document renderers with fictional records, verify file structure and physical dimensions, and do not claim QR correctness until a decoder has verified the encoded value.
530. Do not run existing authenticated E2E harnesses against the root environment until the QA isolation guard and role fixtures have been verified. Keep the separate external sales application out of scope.
531. Complete Phase 3 reporting and blockers without starting Phase 4 or adding a QA dashboard.
>>>>>>> 6f3ee75 (test user)
