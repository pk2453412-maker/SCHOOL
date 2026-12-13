# WhatsApp Cloud API Webhook Security & Verification

- **Cryptographic Signature Verification**: Inbound POST webhooks to `/api/v1/webhooks/whatsapp/[endpointId]` validate the raw unparsed request body against `X-Hub-Signature-256` using HMAC-SHA256 (`verifyWebhookHmacSha256` with `crypto.timingSafeEqual`). Verify-token GET challenges do not authenticate POST traffic.
- **Account-Bound Tenant Resolution**: Incoming requests never self-declare `schoolId`; tenant ownership is resolved solely from registered `webhook_endpoint_id` and verified `phone_number_id` bindings.
- **Replay & Out-of-Order Resilience**: `ProviderWebhookEvent` deduplicates `(school_id, provider_account_id, provider_event_id)` idempotently, and `resolveMonotonicDeliveryStatus` blocks stale status callbacks from regressing `READ` or `DELIVERED`.
