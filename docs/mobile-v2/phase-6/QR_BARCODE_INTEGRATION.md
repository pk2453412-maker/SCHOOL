# QR and barcode integration

- Shared scanner route `app/(shared)/scanner.tsx` uses the existing native scanning component with camera permission, scan frame, flashlight control where supported, duplicate-scan prevention, manual input fallback, and error states.
- QR verification uses existing `verifyQr` endpoint; results are limited to valid/invalid/expired/revoked/unavailable and displayed with minimal authorized data.
- Library return accepts scanned or manually entered barcode.
- Used across authorized ID-card, book, asset, visitor pass, examination-document and attendance use cases where backend services exist.

## Limitations

- Scanned identifiers are validated by backend services; the client never trusts scanned URLs or embedded instructions.
- Hardware camera scanning could not be exercised in this run. Test on a physical device or development build.
