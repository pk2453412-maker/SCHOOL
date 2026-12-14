# Image Optimization Report

ImageGen produced **7,55,81,519 B** of original PNGs. The 30 local WebPs total **58,02,240 B**, a **92.3%** reduction. [Dimensions and file sizes](IMAGE_ASSET_MANIFEST.md)

- Sharp crops the photos to their target ratios and encodes WebP. The pipeline preserves native pixel density, including the 1664 px editorial panoramas.
- The marketing image component uses native lazy loading, intrinsic dimensions, reserved aspect ratios, responsive sizes and the Next.js optimizer.
- The four live template previews read local WebP through the existing website renderer’s media map. Gallery cards and the interactive marketing studio use responsive Next.js image candidates.
- Story, profile and network selectors mount the selected asset when opened.
- Contact and booking place the photo beside the form on desktop. Narrow screens prioritize the inquiry controls and form.
- Crops use object positioning and narrower mobile frames. The image transition for interactive selections respects reduced motion.

## Browser measurements

See [the visual review](IMAGE_VISUAL_REVIEW.md) for responsive requests, Largest Contentful Paint, Cumulative Layout Shift and measurement conditions.

## Homepage mobile Lighthouse

The development-server run scored **60 before** and **70 after**. LCP measured **1.41 s before** and **1.65 s after**. CLS was **0 in both runs**. Total transfer measured 2,066,358 B before and 2,165,363 B after. These are local development measurements.

The 390 px opening view recorded zero new photo requests before scrolling. The campus photograph’s 384 px WebP response was 20,952 B when requested by the browser image optimizer.
