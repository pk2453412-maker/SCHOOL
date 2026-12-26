# 13. Production Readiness & Hosting Checklist

- **Final Decision**: **READY WITH MINOR ISSUES** (Codebase builds cleanly with zero marketing errors/warnings/a11y violations; remaining external/runtime dependencies require deployment-environment config).

## Production Readiness Verification Matrix
- `tsc --noEmit` (`pnpm --filter @arclivo/web typecheck`): **PASS** (Exit 0; requires `NODE_OPTIONS=--max-old-space-size=8192`)
- ESLint on `(marketing)` & `features/marketing`: **PASS** (0 errors, 0 warnings)
- Marketing Vitest Suite: **PASS** (7 files, 58/58 passed)
- Production Build (`next build --webpack`): **PASS** (`595/595` static pages, compiled + typed cleanly with `NODE_OPTIONS=--max-old-space-size=8192`)
- Route Crawl (`243` URLs on `next start`): **PASS** (`243/243` HTTP 200, 0 console errors, 0 page errors)
- Accessibility (`axe-core` WCAG 2.2 AA): **PASS** (`0` violations across 15 audited routes)
- Responsive Layout Matrix: **PASS** (`0/182` horizontal overflows across 14 viewports)

## Production Environment Variables Required (Names Only — No Values)
- `APP_URL` (must be canonical `https://` public marketing origin — controls `metadataBase`, JSON-LD `Organization`/`WebSite` URLs, and `/sitemap.xml` hosts)
- `PLATFORM_MARKETING_DOMAIN`, `PLATFORM_DOMAIN`, `PORTAL_DOMAIN`, `PLATFORM_ADMIN_DOMAIN`, `API_DOMAIN` (domain routing & `robots.txt` separation)
- `DATABASE_URL` / `AUTH_RESOLVER_DATABASE_URL` (public plan catalog lookup, CMS articles, and public sales lead intake)
- `RESEND_API_KEY` / `RESEND_FROM_EMAIL` (if sales notification emails are desired)
- **Build Heap Note**: Set `NODE_OPTIONS="--max-old-space-size=8192"` in CI/CD during Next.js production builds due to full monorepo TypeScript footprint (`next.config.ts` keeps `webpackBuildWorker: false`).

## Google Search Console Post-Deploy Steps
1. Verify ownership via DNS TXT record on canonical production `APP_URL`.
2. Submit `https://<APP_URL>/sitemap.xml`.
3. Inspect key landing pages (`/`, `/products/school-erp`, `/pricing`, `/blog`, `/book-demo`) via URL Inspection once live.
*(Do not report Search Console indexing as active until verified post-deployment.)*
