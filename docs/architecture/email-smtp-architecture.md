# SMTP Email & Deliverability Architecture

- **Pure Node.js SMTP Transport**: `SmtpEmailProvider` (`packages/communication/src/channels/email/index.ts`) provides authenticated TLS/STARTTLS SMTP transmission with strict CRLF (`\r\n`) header-injection rejection (`assertNoHeaderInjection`) and SSRF private-network blocking.
- **Acceptance vs Delivery Distinction**: SMTP acceptance is recorded accurately as `PROVIDER_ACCEPTED` (or `SANDBOX_SIMULATED` in local capture mode), distinct from `DELIVERED`, and processed inbound bounce/complaint webhooks automatically add entries to `comm_suppressions`.
- **Deliverability Checklist**: `evaluateEmailDeliverability` tracks school-level SPF, DKIM, DMARC, Reply-To, and TLS configuration without modifying external DNS records automatically.
- **Responsive HTML + Plain Text**: `renderResponsiveEmailHtml` escapes all user values safely while preserving plain-text alternatives.
