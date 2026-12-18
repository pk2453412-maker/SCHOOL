# Document acceptance matrix

The fixed worker profile currently generates fictional student ID-card and certificate artifacts. Historical Phase 3 evidence records 24 PDFs, 33 PNGs and 37 PDF pages with structural checks, and visual samples of one student ID card, one certificate and one A4 sheet. It records no QR decoding or physical print. The current Phase 5 `pnpm qa:documents` run passed 1 test; this is a source-level test and does not create a Control Center run record.

| Document type            | Current automated profile | Generated output evidence         | Content/branding/layout              | QR/download  | Physical print | Status  |
| ------------------------ | ------------------------- | --------------------------------- | ------------------------------------ | ------------ | -------------- | ------- |
| Student ID card          | Student documents         | Historical fictional artifact run | Structure checked; one visual sample | Not verified | Not verified   | Partial |
| Student certificate      | Student documents         | Historical fictional artifact run | Structure checked; one visual sample | Not verified | Not verified   | Partial |
| Employee ID card         | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Employee certificate     | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Transfer certificate     | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Bonafide certificate     | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Report card              | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Mark sheet               | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Fee invoice              | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Payment receipt          | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Payslip                  | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Joining letter           | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Experience certificate   | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |
| Other PDF/PNG generators | None registered           | None claimed                      | Not verified                         | Not verified | Not verified   | Gap     |

Artifact paths from the historical Phase 3 sample are documented in `docs/qa/phase-3/GENERATED_DOCUMENT_MANIFEST.md`. Do not interpret those sample artifacts as evidence for every document type or as current-build worker evidence.
