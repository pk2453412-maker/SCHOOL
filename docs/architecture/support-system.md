# Support system architecture

Phase 10 adds a centralized support foundation sharing the existing school,
platform, user, permission, audit, number-series, and support-access models.
Ticket data is tenant-owned and ticket messages separate public visibility
from private support notes.

The package `@arclivo/support` owns pure lifecycle, SLA, validation, and text
sanitization logic. Database mutations remain in server services and require
verified tenant or platform authorization.

## Phase 10 implementation status

The centralized source foundation now includes ticket assignment, escalation
history, support analytics, feature requests, bug reports, incident APIs,
knowledge-base publication, public help rendering, and operations health
routes. Internal notes are excluded from school ticket reads and remain
platform-only. Private attachment download, malware scanning, full
business-calendar SLA, notification delivery, and live queue execution remain
explicitly unimplemented until their dependencies are configured and tested.

## Attachment implementation

Support upload and download require verified school or platform authorization
and tenant/ticket checks. Uploads accept JPEG, PNG, WebP, PDF, and plain text,
validate MIME and file signatures, enforce a 10 MB limit, and store SHA-256
checksums and private randomized paths. Download verifies size and checksum.
Internal platform attachments remain excluded from school routes. Malware
scanning is still required before production activation.
