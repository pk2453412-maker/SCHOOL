# Camera, file selection, and upload manager

- Reusable camera and file-picker modules already exist in the mobile app (expo-image-picker, expo-document-picker) with permission requests at point of use, preview and confirmation before upload.
- Centralized upload manager supports progress, cancellation, retry, multi-file handling, failure recovery, compression settings, duplicate-submission prevention, and only reports success after backend confirmation.
- Uploads use the existing VPS-backed storage backend. No Cloudinary, Firebase Storage, or external object store was introduced.
- Backend validates file type, size, permissions, and record association.

## Verification status

Not verified with real camera/gallery/files on a device in this run. Android/iOS permission prompts, large-file behavior, and upload recovery need physical/development-build testing.
