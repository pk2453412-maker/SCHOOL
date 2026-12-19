# Secure document viewer

- Shared viewer route `app/(shared)/document-viewer.tsx` renders authorized PDFs and images with zoom, page navigation/count, loading progress, secure download, authorized sharing, and error recovery.
- Role document centers reuse shared components for student ID cards, employee ID cards, certificates, report cards, admit cards, invoices, receipts, payslips, learning materials, and employment documents.
- Record-level permissions are enforced by backend document endpoints; viewer only receives authorized URLs/records.
- Temporary downloads are cleaned up; user-exported copies may remain outside application control.

## Exo Go note

Full native PDF rendering may require a custom development build. Device verification of PDF memory use, zoom/navigation, and external open was not performed in this run.
