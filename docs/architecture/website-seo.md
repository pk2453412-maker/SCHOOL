# Multi-Tenant Technical SEO Architecture

## Core Modules (`@arclivo/website-builder/seo`)
- **Metadata Engine (`metadata.ts`)**: Generates school-specific Next.js Metadata (`titleTemplate`, `metaDescription`, `alternates.canonical`, reciprocal `hreflang` ONLY when multiple locales exist, verification meta tags, and `noindex` on previews/restricted pages).
- **Canonical Resolver (`canonical.ts`)**: Builds self-referencing HTTPS canonicals exclusively from the verified `primaryHostname` (never from untrusted host headers).
- **Tenant Sitemap (`sitemap.ts` -> `/sitemap.xml`)**: Emits XML `<urlset>` containing published pages and approved detail routes (`/notices/*`, `/events/*`, `/gallery/*`, `/careers/*`), automatically excluding drafts, private intake `/apply`, reserved routes, `noindex` pages, and redirect sources.
- **Dynamic Robots (`robots.ts` -> `/robots.txt`)**: Protects `/api/`, `/admin/`, `/portal/`, `/preview/`, `/apply`, `/_next/`, and declares `Sitemap: https://<primaryHostname>/sitemap.xml`. Private routes enforce server authentication & RLS independently.
- **Structured Data (`structured-data.ts`)**: Emits XSS-escaped (`<` -> `\u003c`) JSON-LD `@graph` for `School`, `WebSite`, `WebPage`, `BreadcrumbList`, plus `Event` and `JobPosting` solely from genuine published records.
- **Redirects (`redirects.ts` + `proxy.ts`)**: Enforces HTTP `301`/`302`/`307`/`308` rules with cycle/loop checks, >3-hop chain prevention, reserved-route blocking, and open-redirect denial.
- **Technical SEO Audit (`auditing.ts`)**: Deterministic 100-point rubric (`metadata` 20, `technical` 25, `content` 20, `links` 15, `accessibility` 10, `media` 10) with clear internal-score disclaimers and SSRF private-IP filtering.
