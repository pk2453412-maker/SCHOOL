# 08. Website Performance & Core Web Vitals Report

- **Lighthouse CLI Status**: **NOT TESTED** (`lighthouse` CLI package is not installed in workspace `node_modules`).
- **Browser Telemetry Method**: Measured against the production Next.js 16 server (`next build --webpack`, `next start --port 3001`) using Chromium `PerformanceNavigationTiming`, Paint Timing (`first-contentful-paint`), `largest-contentful-paint`, and `layout-shift` PerformanceObservers (`1440×900`). Localhost telemetry represents local lab timing rather than real-user field CrUX telemetry.

## Post-Fix Chromium Performance Telemetry (15 Representative Pages)

| Route | TTFB (ms) | FCP (ms) | LCP (ms) | CLS | DOM Complete (ms) | Transferred (KB) | Resources |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/` | 15 | 176 | 176 | **0.0001** | 263 | 334 | 76 |
| `/products/school-erp` | 3 | 116 | 116 | **0.0007** | 138 | 40 | 55 |
| `/features` | 3 | 88 | 88 | **0.0007** | 147 | 16 | 57 |
| `/solutions/principals` | 3 | 88 | 88 | **0.0001** | 144 | 45 | 56 |
| `/pricing` | 10 | 124 | 124 | **0.0002** | 175 | 22 | 54 |
| `/pricing-calculator` | 11 | 92 | 92 | **0.0001** | 153 | 18 | 52 |
| `/book-demo` | 6 | 84 | 84 | **0.0002** | 120 | 48 | 59 |
| `/request-quote` | 6 | 76 | 76 | **0.0210** | 129 | 19 | 48 |
| `/request-callback` | 6 | 72 | 72 | **0.0001** | 126 | 23 | 56 |
| `/contact` | 2 | 76 | 76 | **0.0001** | 132 | 18 | 53 |
| `/blog` | 3 | 100 | 100 | **0.0001** | 141 | 256 | 64 |
| `/help` | 13 | 116 | 116 | **0.0001** | 165 | 40 | 71 |
| `/resources` | 10 | 96 | 96 | **0.0009** | 165 | 156 | 77 |
| `/faq` | 3 | 76 | 76 | **0.0001** | 131 | 14 | 53 |
| `/partners` | 3 | 80 | 80 | **0.0231** | 139 | 58 | 66 |

## Key Optimization Implemented (CLS Bug Fix)
- **Before Fix**: `/book-demo` measured **CLS `0.7522`**, `/request-quote` measured **CLS `0.5377`**, and `/request-callback` measured **CLS `0.5249`** because static prerendering rendered empty `<Suspense fallback>` shells and swapped the entire page DOM on client mount.
- **After Fix**: Exporting `dynamic = "force-dynamic"` on those 3 query-aware conversion routes reduced CLS to **`0.0002`**, **`0.0210`**, and **`0.0001`**.
- **Image Optimization**: All editorial photos use `.webp` format (~80–391 KB raw) served via `next/image` with explicit dimensions and responsive `sizes`.
