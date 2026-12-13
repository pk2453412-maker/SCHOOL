# Web Push, Native Mobile Push Foundation & Real-Time SSE

- **Standards-Based Web Push (RFC 8291 / 8292)**: Implemented in pure Node.js inside `packages/communication/src/channels/web-push/index.ts` using P-256 ECDH, HKDF-SHA256, `aes128gcm` payload encryption, ES256 VAPID JWT signatures, and the browser service worker `apps/web/public/sw.js`. Expired HTTP 404/410 subscriptions transition automatically to `EXPIRED`.
- **Real-Time In-App Notification Stream**: `/api/v1/school/notifications/stream` provides an authenticated Server-Sent Events (SSE) feed layered over Redis Pub/Sub (`arclivo:comm:realtime:<schoolId>`), while PostgreSQL `school_notifications` remains the durable authoritative source of truth.
- **Native Mobile Push Foundation**: `MobileDeviceRegistration` (`comm_mobile_device_registrations`) and `MobilePushFoundationProvider` stay disabled until Phase 29 mobile apps and FCM/APNs credentials exist.
