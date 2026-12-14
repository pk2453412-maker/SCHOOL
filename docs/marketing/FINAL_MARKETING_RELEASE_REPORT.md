# Arclivo School Cloud — Marketing Phase 4 Release Report

**Report date:** 14 December 2026 (Asia/Calcutta)  
**Marketing release verdict:** **NOT_READY**  
**Local review URL:** [http://localhost:3000](http://localhost:3000)  
**Staging / production URL:** None supplied; no deployment was performed.

## What changed

This pass fixed the narrow template-studio overflow, kept preview links inside the studio, replaced its opaque home label and sample name, removed nested main landmarks from demo and preview renderers, added marketing-only error and not-found surfaces, expanded marketing sitemap/robots handling, set a scoped metadata base and original 1200×630 share image, made the dev command explicitly use Webpack, and added regression coverage. Existing school-domain and tenant routes were kept separate.

## Measured local results

- **32 planned marketing route types** are implemented. The local sitemap lists 85 URLs: 29 static paths, 20 available templates, 30 help pages and six published catalog resources. All 85 returned HTTP 200 with a title, canonical and one main landmark; no duplicate titles were found.
- Four invalid/draft dynamic slugs returned HTTP 404; the browser showed branded recovery UI and noindex metadata.
- The link sweep extracted **115 unique same-origin destinations** from sitemap responses (excluding template-preview website links); **0 returned HTTP errors**. This does not mean every JS control or external link was activated.
- All **seven guided product demo stops** were selected in the live browser; each rendered one main landmark and one page-level h1. The template preview About link stayed at the studio URL and switched the preview page.
- Template studio document width measured 375px at a 390px viewport and 305px at a 320px viewport (15px browser scrollbar); horizontal overflow was not observed.
- Home JSON-LD parsed in the browser. `/sitemap.xml`, `/robots.txt` and the original share PNG returned successfully. No `APP_URL` is set, so localhost is the active fallback canonical base.
- Two valid synthetic API submissions returned HTTP 503 `PERSISTENCE_UNAVAILABLE`, as expected without `DATABASE_URL`. No lead records or notifications were created.
- Marketing suite: **30 tests passed, 0 failed**. Web TypeScript passed. Scoped ESLint exited 0 with one existing Pages-directory warning. Production Webpack build compiled and generated 250/250 pages using the bounded 8 GB Node heap.

## Acceptance matrix

| Category | Total | Passed | Failed | Untested | Blocked |
|---|---:|---:|---:|---:|---:|
| Public marketing sitemap URLs | 85 | 85 | 0 | 0 | 0 |
| Published catalog dynamic pages (templates/help/resources) | 56 | 56 | 0 | 0 | 0 |
| Unique same-origin anchor destinations | 115 | 115 | 0 | 0 | 0 |
| Guided product demo module states | 7 | 7 | 0 | 0 | 0 |
| Public form endpoints | 2 | 0 live persistence | 0 | 0 | 2 (database not configured) |
| Pricing | 1 public route | Route renders without fabricated price | — | Approved plan values and full commercial workflow | 1 (catalog approval absent) |
| Template URLs / sandbox | 20 URLs + 1 interactive preview | 20 URLs; preview navigation and narrow widths | 0 | Full visual comparison of all 20 previews | Production publication workflow unavailable |
| CRM workflows | 2 intake flows | Schema/mock paths only | 0 | Live records, assignment, follow-up, notification | 2 (database/CRM absent) |
| SEO technical | 85 page metadata checks plus sitemap/robots/schema | 85 metadata sets; sitemap, robots and JSON-LD locally valid | 0 | External validator / production host | Domain and Search Console setup |
| Responsive visual checks | 3 explicitly reviewed widths (1440, 390, 320) | 3 | 0 known spill | 1024, 768 and every route at mobile | — |
| Accessibility | Semantic landmark/heading spot checks | 85 local main landmarks; 7 demo states | — | Axe/WCAG, full keyboard, contrast, screen-reader review | — |
| Security | Scoped source and API boundary checks | Local form safeguards and preview boundary reviewed | 0 confirmed marketing blocker | Pen test, production headers, configured tenant/database tests | Environment-dependent tests |
| Regression suite | 30 marketing tests | 30 | 0 | Full monorepo suite | — |

“Passed” counts are limited to the stated checks. Buttons and JS-only controls were exercised selectively; their complete denominator was not enumerated. No result is inferred from a visual attempt alone.

## Design and SEO acceptance

Connected Campus identity, original campus illustration, typographic palette, responsive homepage, template preview and product differentiators are present in source and render locally. This pass fixed targeted composition and interaction defects, not every page at studio sign-off. No saved screenshot/contact-sheet paths exist; see the [visual evidence log](FINAL_SCREENSHOT_GALLERY.md). The local technical SEO foundation is in place, but the production canonical domain, Search Console verification, sitemap submission and actual index count are unavailable.

No Lighthouse/Core Web Vitals, LCP/CLS/INP/TTFB, transfer-size, field-performance or external accessibility scores were measured. Build time is not a user-performance measurement.

## Separate readiness verdicts

| Area | Verdict |
|---|---|
| Marketing design completion | **PARTIAL** — targeted review and fixes complete; full saved screenshot comparison outstanding. |
| Marketing functionality | **PARTIAL** — routes and selected UI states work locally; real persistence and complete interaction coverage are missing. |
| Sales CRM integration | **EXTERNAL_CONFIGURATION_REQUIRED** — valid local API requests returned 503 because database/CRM configuration is absent. |
| SEO technical readiness | **PASS locally / EXTERNAL_CONFIGURATION_REQUIRED** — metadata, sitemap, robots and schema are locally checked; production domain is not configured. |
| Google indexing verification | **NOT_TESTED** — no Search Console access or deployed domain. |
| Marketing deployment readiness | **EXTERNAL_CONFIGURATION_REQUIRED** — no staging domain/environment; deployment was not performed. |
| Commercial launch readiness | **NOT_READY** — pricing, legal, contact/support and sales-operation approvals remain. |
| Full Arclivo School Cloud production readiness | **NOT_READY** — see preserved project-wide report. |
| Android application readiness | **NOT_READY** — signed artifact and device verification remain open. |
| iPhone PWA readiness | **PARTIAL** — preview/architecture copy exists; installed authenticated workflow is unverified. |

## Remaining launch gates

Set the approved public domain and production environment, configure a staging database/CRM and notification sandbox, verify synthetic lead persistence end to end, approve pricing and legal/commercial copy, finish the screenshot/accessibility/performance review, complete full-project regression/security gates, then verify staging and Search Console separately. Details are in [remaining blockers](REMAINING_BLOCKERS.md) and the [launch checklist](LAUNCH_CHECKLIST.md).

The project-wide release decision is intentionally unchanged. Marketing work does not clear ERP, tenant-isolation, native-build, migration, or infrastructure blockers.
