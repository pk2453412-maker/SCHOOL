# Image Visual Review

## Screenshots

[Open the screenshot gallery](image-review/index.html). It links to the original JPEG captures at their recorded resolution.

- **Before:** parent revision `3dd6e7d` was extracted to a temporary directory and served separately. The homepage editorial section and builder were captured at 390 and 1440 px. The enhanced revision is `e1235b5`.
- **Enhanced revision:** the same sections were captured on the current revision before the final layout fixes.
- **Final:** 52 viewport captures cover 26 enhanced routes at 390 and 1440 px. Captures are centered on the first marketing photograph when present; form asides hidden on mobile remain hidden.

The homepage comparison preserves the interactive campus illustration. The wide photograph appears below the editorial statement.

## Responsive checks

Chrome checked the 26 routes at 320, 390, 768, 1024, 1440 and 1920 px: **156/156** final renders fitted the viewport, had a canonical link and had no broken images after decoding. The browser recorded no uncaught runtime exceptions.

The first sweep found a 10 px overflow on the mobile-apps page at 320 px. The device grid now permits shrinking and wraps its labels. The marketing template preview also keeps its sample header inside the preview instead of letting it cover the site navigation. Both fixes were reviewed in the final captures.

## Functional checks

- 17 control checks passed: homepage chapters, ERP, website builder, mobile branding and roles, LMS, finance, attendance, HR, examinations, automation, analytics, school profiles, school groups, pricing, guided demo and template viewport. Sandboxed About navigation also passed.
- School profile, group and homepage chapter changes also changed their photographs.
- Empty demo and contact forms failed native validation as expected. Synthetic API requests returned 400 for invalid input and 503 for valid input without a database; no lead was saved. [Form results](image-review/form-checks.json)
- A development school fixture returned HTTP 200 for its home and about routes; the home contained the school identity and no marketing photo URL. Live tenant routing requires a configured database.
- Marketing tests: 30 passed. Web typecheck passed. Full web lint completed with 0 errors and 108 warnings. The changed marketing files passed scoped lint.
- Production [sitemap and link audit](image-review/route-audit.json): 85 HTTP 200 routes with titles and canonical links, 96 marketing link destinations without HTTP errors. Two routes required browser hydration to verify their landmarks; both had one main and at least one H1. Five paths belong to the sandboxed preview. Robots returned HTTP 200.
- Production control checks recorded no console errors or warnings. All 30 image endpoints returned the expected WebP type and byte count.
- The production build passed with `NODE_OPTIONS=--max-old-space-size=8192`. The first attempt compiled but exhausted the default TypeScript heap.

## Visual decisions

All 30 existing WebPs were reviewed together and the final desktop and mobile captures were scanned. The photos remain separate from text and interactive controls. The generated arrival alternative was rejected in favor of the existing image's stronger gate framing and centered teacher. See the [asset manifest](IMAGE_ASSET_MANIFEST.md).

## Reproduce

Start the web app, then run:

```text
node scripts/marketing/visual-review.mjs final http://localhost:3100
node scripts/marketing/visual-review.mjs interactions http://localhost:3100
node scripts/marketing/visual-review.mjs performance http://localhost:3100
node scripts/marketing/build-image-gallery.mjs
```

The runner uses locally installed Chrome through its debugging protocol. Set `CHROME_PATH` if Chrome is installed elsewhere. Raw results are in [responsive results](image-review/final/results.json) and [interaction results](image-review/interactions/results.json).
