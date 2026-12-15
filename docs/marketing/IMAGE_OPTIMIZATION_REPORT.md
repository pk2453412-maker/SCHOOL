# Image Optimization Report

## Files

The 30 published WebPs total **5,802,240 B**. Their dimensions and byte counts match the [asset manifest](IMAGE_ASSET_MANIFEST.md). The previous revision recorded **75,581,519 B** of source PNGs, a **92.3%** reduction. The original PNGs were not available in this checkout, so their recorded sizes were not independently measured.

The additional arrival candidate was generated in this review: **2,766,551 B** PNG to **231,130 B** WebP at 1448 × 1086 using Sharp quality 82. It was retained as review evidence and was not published.

Run `node scripts/marketing/audit-image-assets.mjs` to recheck the published files against the manifest. [Measured file data](image-review/asset-audit.json) includes every path, dimension and size.

## Delivery

- `EditorialImage` uses Next.js Image with explicit intrinsic dimensions, responsive sizes and reserved aspect ratios.
- The homepage illustration remains the hero. The courtyard image is below the fold and loads lazily.
- Chapter, profile and campus selectors mount the selected image. Template media stays within the marketing preview renderer.
- The mobile device grid wraps its labels at narrow widths. The template preview header stays inside its frame.

## Browser measurements

Local production build, unthrottled headless Chrome, cache disabled, fresh navigation and 2.5 seconds of observation:

| Homepage viewport | LCP | CLS | Transfer | Initial photo requests |
| --- | ---: | ---: | ---: | ---: |
| 390 px | 224 ms | 0.00152 | 732,210 B | 0 |
| 1440 px | 148 ms | 0.00121 | 1,075,086 B | 2 |

At desktop width Chrome's native lazy loading fetched the courtyard and arrival photos before scrolling. It did not fetch the entire collection. The courtyard response was 20,952 B for the 384 px candidate and 252,790 B for the desktop candidate. These are single local lab runs, not field measurements or Lighthouse scores. Lighthouse was not installed.

See [raw measurements](image-review/performance/results.json) and [the visual review](IMAGE_VISUAL_REVIEW.md).
