# VPS file storage

Files stay on the VPS persistent filesystem. PostgreSQL stores metadata and a
relative randomized `storage_key`, never absolute paths or file bytes. The
`FileAsset` model records school/optional branch IDs, original filename, MIME
type, byte size, checksum, visibility, category, lifecycle status, and
timestamps. Database constraints reject cross-school branch references,
absolute/traversal-like storage keys, negative sizes, and public visibility for
student/staff documents.

```text
storage/
  public/schools/{schoolId}/{branding,banners,website,gallery}/{randomUuid}
  private/schools/{schoolId}/{students,teachers,staff,documents,receipts,certificates,report-cards}/{randomUuid}
  temp/
  backups/
```

`@arclivo/storage` validates school/category identifiers, emits opaque relative
keys, checks lexical containment, rejects symbolic links while creating
directories, and initializes Linux private/temp/backup directories with mode
`0700` and public directories with mode `0750`. Configure the application
account as the owner. Mount `STORAGE_ROOT` to a persistent VPS bind mount or
Docker volume; do not mount `storage/private` into Next.js `public/` or expose
it in Nginx.

Provisioning commits before filesystem creation. The resulting
`ProvisioningRequest.storageStatus` starts as `PENDING`.
`reconcileSchoolStorage` is a separate, idempotent operation that creates the
school directories and records a retry count/status; filesystem failures are
surfaced and marked `FAILED`. A worker schedule/queue for automatic
reconciliation is not implemented yet.

There is no upload/download endpoint in this phase. Before adding one, implement
authorization, MIME/content inspection, randomized writes, size and quota
limits, malware scanning, image decoding/re-encoding, audit events, retention,
and private-file access checks. Public visibility must be explicitly granted
only to intended website media.
