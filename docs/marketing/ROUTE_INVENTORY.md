# Marketing Route Inventory

## Route types

The marketing route group implements all **32 planned route types** from the Phase 4 brief. It has 30 static page routes, including the `/privacy-policy` compatibility alias, and three dynamic page route files (`/templates/[slug]`, `/help/[slug]`, `/resources/[slug]`). The planned type count treats `/templates`, `/help`, and `/resources` as their index routes, so its 32 total includes three dynamic types and 29 static types.

| Group | Routes |
|---|---|
| Core | `/`, `/product`, `/features` |
| Products | `/products/school-erp`, `/products/website-builder`, `/products/mobile-apps`, `/products/lms`, `/products/finance`, `/products/attendance`, `/products/hr-payroll`, `/products/examinations`, `/products/automation`, `/products/analytics` |
| Solutions | `/solutions/schools`, `/solutions/school-groups` |
| Commercial and company | `/pricing`, `/templates`, `/demo`, `/book-demo`, `/about`, `/contact`, `/security` |
| Public content | `/help`, `/help/[slug]`, `/resources`, `/resources/[slug]`, `/faq` |
| Legal | `/privacy`, `/terms`, `/data-protection`, `/refund-policy` |
| Existing alias | `/privacy-policy` canonicalizes to `/privacy` |

## Local HTTP sweep

The sitemap returned **85 URLs**: 29 primary static paths plus 56 catalog-backed dynamic pages (20 available templates, 30 help guides, and 6 published resource articles). Each returned HTTP 200, a title, one main landmark, and a canonical in the local audit. No duplicate titles were found in those 85 responses. The alias was separately observed at HTTP 200. Database-published CMS additions were unavailable because no database URL was configured.

Four invalid/draft slugs were verified at HTTP 404: an unknown template, a known draft resource, an unknown resource, and an unknown help guide. The client-rendered marketing 404 showed one main landmark in the browser.
