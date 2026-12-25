# Student documents test record

## Supported source inventory

Student documents include self-service documents, digital ID card/PDF, certificates/PDF, admit cards and report cards. The application uses existing school branding and authorized binary routes.

## Workflow record

| Check | Status | Evidence / blocker |
| --- | --- | --- |
| Student document route authorization | PARTIALLY VERIFIED | Existing security suite covers Student document access contracts; see TEST-RESULTS.md. |
| ID card/certificate generation and school branding | NOT TESTED against school records | No isolated database/storage or authenticated school session. |
| PDF dimensions, print, clipping, photo and QR behavior | NOT TESTED | Browser/device preview unavailable. |
| Document download and file integrity | BLOCKED | Test object storage and authenticated account unavailable. |
| Student ID card/certificate view source | PASS (source present) | Web and Android routes/services exist; source presence is not runtime proof. |
