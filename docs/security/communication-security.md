# Phase 25 — Communication Platform Security Architecture

- **Tenant & Credential Boundaries**: All 38 `comm_*` tables enforce PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` via `app.current_school_id`. Secrets stay encrypted in `comm_credentials` and never appear in API responses, Redis payloads (`assertNoSecretsInPayload`), or client components.
- **SSRF & Header Injection Defense**: `assertSafeOutboundHost` blocks loopback (`127.0.0.1`, `localhost`, `::1`), RFC 1918 private subnets, and cloud metadata IPs (`169.254.169.254`), while `assertNoHeaderInjection` blocks CR/LF injection across all SMTP headers and subject lines.
- **Internal Note & Minor Safeguarding**: Internal conversation notes stay restricted to staff (`INTERNAL_STAFF_ONLY`), direct teacher-to-student private DMs fail closed (`evaluateDirectMessageSupervision`), and executable email/WhatsApp attachments are blocked (`validateCommunicationAttachment`).
