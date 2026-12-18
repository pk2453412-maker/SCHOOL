# Student ID card report

All 10 registered student ID card presets generated actual front/back PNG files at the renderer's 300 DPI size and two-page PDFs. PDF signatures, page counts, CR80 MediaBox dimensions, and PNG readability were asserted. The full registry renderer tests also passed. One generated card PNG was visually inspected and showed readable English and Devanagari text with a visible draft watermark and photo placeholder.

Actual artifacts are in the ignored QA run directory listed by `artifacts/qa/runs/*/documents/results.json`. QR decode was not run; do not treat visual QR appearance as scan verification.
