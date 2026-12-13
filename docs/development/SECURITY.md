# Security foundations and deferred controls

- Server secrets are read only in server runtime code and are not passed to
  Client Components.
- Hostname normalization and filesystem path containment are implemented as
  primitives, but domain assignment authorization and tenant resolution are not.
- The storage package separates public and private roots. The private root must
  never be mounted under Next.js `public/` or exposed through Nginx.
- Future uploads require server-side authorization, size and MIME inspection,
  malware scanning, quotas, image decoding/re-encoding, safe thumbnails, and
  audit logging. Never trust a browser-supplied MIME type.
- Future private downloads require authentication and resource-specific
  permission checks; opaque file IDs are not authorization.
- Use rate limits and validated request schemas for externally reachable APIs.
- Add secure session handling, CSRF protections where relevant, CSP/security
  headers, domain ownership verification, and abuse controls in their phases.
- Review dependency updates, database migrations, secret handling, backups,
  retention, and incident response before production.
