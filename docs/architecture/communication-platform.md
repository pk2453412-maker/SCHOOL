# Phase 25 — Centralized Multi-Tenant Communication Architecture

Arclivo School Cloud operates a single centralized multi-tenant communication engine (`packages/communication` + `apps/web/src/server/communication/*`) backed by 38 `comm_*` PostgreSQL tables (`20270101000100_communication_whatsapp_email_sms_inbox`).

- **Strict School Isolation**: Every table enforces UUID primary keys, composite `[id, schoolId]` foreign keys with `ON DELETE RESTRICT`, PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`, and explicit tenant filtering inside `withTenantTransaction`.
- **Single Codebase, Independent Credentials**: Each school configures its own Meta WhatsApp Business Account, SMTP relay, optional India DLT SMS gateway, Web Push VAPID subscriptions, templates, quiet hours, and monthly minor-unit budget caps. School billing and messaging remain isolated from ArclivoLabs platform operations.
- **Transactional Outbox**: ERP modules (Attendance, Fees/Receipts, Examinations, LMS, Transport, Hostel, Library, Admissions, HR) enqueue durable idempotent `comm_outbox_events` rows inside their authoritative business transactions, processed asynchronously by `COMMUNICATION_QUEUE_NAME` (`arclivo-communication`, 19 bounded job handlers).
