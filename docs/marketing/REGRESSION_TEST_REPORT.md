# Marketing Regression Test Report

**Result: PASS for the scoped marketing suite and production build.** This is not a full monorepo regression result.

| Check | Command / environment | Result |
|---|---|---|
| Marketing unit/component/server tests | `node node_modules/vitest/vitest.mjs run apps/web/src/features/marketing` from repository root | 4 files, 30 tests passed; 0 failed. |
| Web TypeScript | `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit --pretty false` from `apps/web` | Passed. |
| Scoped ESLint | Marketing feature/app, root layout, sitemap/robots routes and shared website renderer files | Exit 0; one existing warning because the repo-root `pages` directory referenced by `no-html-link-for-pages` does not exist. |
| Optimized production build | `NODE_OPTIONS=--max-old-space-size=8192 node node_modules/next/dist/bin/next build --webpack` from `apps/web` | Passed compilation, type stage, generation of 250/250 pages and trace collection. |
| Local route audit | Local Next Webpack dev server | 85 sitemap URLs returned HTTP 200 with titles, canonical URLs and one main landmark; four invalid/draft slugs returned 404. |
| Internal links | HTML links extracted from 85 sitemap responses, excluding sandbox website links | 115 unique same-origin destinations checked; 0 HTTP failures. Anchors, external links and JS-only controls were not counted. |
| Interactive browser audit | Local in-app browser | All seven guided product stops have one main and one page-level h1. Template About navigation stayed inside the preview. |

The Next build and standalone TypeScript check required a bounded 8 GB Node heap in this workspace; default 4 GB workers previously ran out of heap without emitting TypeScript diagnostics. Existing unrelated white-label changes and merge conflicts were not reset, and their full regression status is outside this report.

## Post-sync verification — 16 December 2026

After syncing `main` to `2b1ae60166fb128442f3a56fc03b08d2cd94e079`, the marketing suite was rerun: **10 files / 72 tests passed, 0 failed**. `pnpm --filter @arclivo/web typecheck` exited 0.

The first production build attempt compiled but its TypeScript worker exhausted the default 4 GB heap. Retrying with `NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter @arclivo/web build` exited 0: compilation, TypeScript, all **326/326** static pages, page optimization, and build trace collection completed. This is a build check; it does not measure live performance or prove production readiness.

The local review server was not listening on port 3000 during this verification. No new browser route sweep, accessibility scan, screenshot capture, Search Console check, or staging check was performed. Earlier evidence and limitations above remain historical and are not represented as newly repeated checks.
