# VPS filesystem storage foundation

The package provides tenant-scoped path construction, randomized relative
storage keys, path and symbolic-link containment checks, restricted directory
permissions on Linux, filename sanitization, upload-size validation, file
metadata types, and safe directory creation. The school-directory initializer
is idempotent and can be retried by an internal reconciliation task. No upload
API, MIME inspection, or file serving exists yet.

Use the logical structure:

```text
storage/public/schools/{schoolId}/{branding,website,gallery,banners}/
storage/private/schools/{schoolId}/{students,staff,documents,receipts,report-cards,certificates}/
storage/{temp,backups}/
```

Public files are only for deliberately published website media. Private files
must remain outside public static roots and require future server-side
authentication and permission checks to download. Do not pass client-controlled
absolute paths to the filesystem. On Linux, private, temp, and backup
directories are initialized with mode `0700`; public school media directories
use `0750`. Configure the application account as their owner.

Before uploads are enabled, add MIME/content validation, malware scanning,
quotas, image compression and thumbnails, WebP conversion, retention policy,
backup, and restore testing. Ensure filesystem permissions prevent untrusted
users from creating symlinks inside storage.
