# Phase 25 — Communication Verification & Testing Guide

## Automated Verification Suites

- **Unit Suite (`packages/communication/tests/communication.test.ts`)**: Verifies AES-256-GCM encryption/masking, SSRF protection, 24h Meta WhatsApp windows, HMAC-SHA256 webhooks, SMTP CRLF rejection, DLT fail-closed defaults, RFC 8291 Web Push cryptography, multi-child deduplication, 44 templates, campaign snapshots, budget atomic checks, internal-note exclusion, CSV formula safety, and zero-secret BullMQ payloads.
- **Integration, Security & UI SSR Suites (`tests/phase25/`)**: Uses `packages/website-builder/vitest.phase25.config.ts` to test provider onboarding, cross-school phone conflict protection, consent/custody exclusions, campaign budget cutoff, HMAC replay immunity, inbox internal-note isolation, transactional ERP outbox triggers + reminder cancellation on payment, React SSR views, and `/dev/communication` production `notFound()`.
- **PostgreSQL RLS Test (`packages/database/src/communication-isolation.test.ts`)**: Exercises `app.current_school_id` RLS, composite FK restrictions, and ledger immutability when `TENANT_TEST_DATABASE_URL` is provided.

## Known Unconfigured External Runtimes

Live Meta Graph API calls, external SMTP mail delivery, India DLT SMS transmission, live browser Web Push delivery (VAPID), and PostgreSQL RLS execution require external credentials (`COMMUNICATION_LIVE_DELIVERY_ENABLED`, `VAPID_*`, `TENANT_TEST_DATABASE_URL`); local verification validates full cryptographic signing, wire payloads, sandbox capture, and transactional orchestration cleanly.
