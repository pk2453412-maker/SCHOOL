# Phase 17 Architecture — Private Student Documents & Photographs

## VPS Private Object Storage Layout
All student photographs and documents reuse `@arclivo/storage` under strict private paths outside web/Nginx public directories:
`storage/private/schools/<schoolId>/students/<studentId>/<bucket>/<fileId>`
Supported buckets (`StudentPrivateBucket`): `profile`, `admission`, `identity`, `previous-education`, `certificates`, `other-documents`, `id-cards`, `exports`, `imports`.

## Upload Security Pipeline (`uploadStudentDocumentOrPhoto`)
1. Permission check (`students.manage_documents`), branch authorization check, and student tenant verification.
2. Category & MIME check (`PROFILE_PHOTO` accepts JPEG/PNG/WEBP up to 5 MB; student docs accept PDF/JPEG/PNG/WEBP up to 10 MB).
3. Binary magic-byte inspection (`inspectUploadedFileSignature`) rejecting Windows PE (`MZ`), Linux ELF (`\x7fELF`), shell shebangs (`#!`), and mismatched MIME types (`400 INVALID_FILE_SIGNATURE`).
4. Storage quota verification (`file_assets` active byte usage against active subscription `storageBytes` limit).
5. `FileAsset` created with `visibility = 'PRIVATE'`; replacement preserves prior references until the new disk write succeeds (`replaced_by_document_id`, `is_archived`).
6. Profile photographs are **never** linked into school website CMS galleries or public URLs; access requires authenticated streaming via `/api/v1/school/students/[id]/files/[fileAssetId]` with `Cache-Control: private, no-store, max-age=0`.

## Document Verification Workflow
Authorized reviewers (`students.verify_documents`) transition documents across `PENDING`, `VERIFIED`, `REJECTED`, `EXPIRED`, and `NOT_REQUIRED` while recording reviewer ID, timestamp, and notes/rejection reason.
